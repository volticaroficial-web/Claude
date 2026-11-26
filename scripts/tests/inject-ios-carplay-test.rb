require 'minitest/autorun'
require 'tmpdir'
require 'fileutils'
require 'open3'
require 'xcodeproj'

class InjectIosCarplayTest < Minitest::Test
  PHONE = 'UIWindowSceneSessionRoleApplication'
  CAR = 'CPTemplateApplicationSceneSessionRoleApplication'
  APP_DELEGATE = <<~SWIFT
    import UIKit
    import Capacitor

    @UIApplicationMain
    class AppDelegate: UIResponder, UIApplicationDelegate {
        var window: UIWindow?
        // capacitorDidRegisterForRemoteNotifications push callbacks
    }
  SWIFT

  def setup
    @root = Dir.mktmpdir('volticar-carplay-')
    @app = File.join(@root, 'ios/App/App')
    FileUtils.mkdir_p([@app, File.join(@root, 'scripts'), File.join(@root, 'ios-native/carplay')])
    src = File.expand_path('../..', __dir__)
    FileUtils.cp(File.join(src, 'scripts/inject-ios-carplay.rb'), File.join(@root, 'scripts'))
    %w[PhoneSceneDelegate.swift CarPlaySceneDelegate.swift].each do |name|
      FileUtils.cp(File.join(src, 'ios-native/carplay', name), File.join(@root, 'ios-native/carplay'))
    end
    project = Xcodeproj::Project.new(File.join(@root, 'ios/App/App.xcodeproj'))
    project.new_target(:application, 'App', :ios, '15.0')
    project.main_group.new_group('App', 'App')
    project.save
    # Capacitor 8.4 template: classic lifecycle, no scene manifest.
    Xcodeproj::Plist.write_to_path({ 'CFBundleIdentifier' => 'br.com.volticar.hub', 'UIMainStoryboardFile' => 'Main' }, info_path)
    Xcodeproj::Plist.write_to_path({ 'aps-environment' => 'production' }, File.join(@app, 'App.entitlements'))
    File.write(File.join(@app, 'AppDelegate.swift'), APP_DELEGATE)
    File.write(File.join(@app, 'GoogleService-Info.plist'), '<plist/>')
  end

  def teardown = FileUtils.remove_entry(@root)
  def info_path = File.join(@app, 'Info.plist')

  def inject
    out, err, status = Open3.capture3(RbConfig.ruby, File.join(@root, 'scripts/inject-ios-carplay.rb'))
    assert status.success?, "#{out}\n#{err}"
  end

  def test_final_info_plist_declares_phone_scene_with_storyboard_and_carplay
    inject
    info = Xcodeproj::Plist.read_from_path(info_path)
    assert_equal 'br.com.volticar.hub', info['CFBundleIdentifier']
    manifest = info.fetch('UIApplicationSceneManifest')
    assert_equal true, manifest['UIApplicationSupportsMultipleScenes']
    assert_equal 'Main', info['UIMainStoryboardFile']
    phone = manifest['UISceneConfigurations'].fetch(PHONE)
    assert_equal 1, phone.length
    assert_equal 'UIWindowScene', phone.first['UISceneClassName']
    assert_equal '$(PRODUCT_MODULE_NAME).PhoneSceneDelegate', phone.first['UISceneDelegateClassName']
    assert_equal 'Main', phone.first['UISceneStoryboardFile']
    car = manifest['UISceneConfigurations'].fetch(CAR).first
    assert_equal 'CPTemplateApplicationScene', car['UISceneClassName']
    assert_equal '$(PRODUCT_MODULE_NAME).CarPlaySceneDelegate', car['UISceneDelegateClassName']
  end

  def test_entitlements_keep_push_and_add_carplay_charging
    inject
    ent = Xcodeproj::Plist.read_from_path(File.join(@app, 'App.entitlements'))
    assert_equal({ 'aps-environment' => 'production', 'com.apple.developer.carplay-charging' => true }, ent)
    assert_includes File.read(File.join(@app, 'AppDelegate.swift')), 'capacitorDidRegisterForRemoteNotifications'
    assert File.exist?(File.join(@app, 'GoogleService-Info.plist'))
  end

  def test_twice_is_idempotent_with_both_delegates_compiled_and_signing_set
    2.times { inject }
    target = Xcodeproj::Project.open(File.join(@root, 'ios/App/App.xcodeproj')).targets.find { |t| t.name == 'App' }
    %w[PhoneSceneDelegate.swift CarPlaySceneDelegate.swift].each do |name|
      assert_equal 1, target.source_build_phase.files_references.count { |f| f.display_name == name }
    end
    target.build_configurations.each { |c| assert_equal 'App/App.entitlements', c.build_settings['CODE_SIGN_ENTITLEMENTS'] }
    scenes = Xcodeproj::Plist.read_from_path(info_path)['UIApplicationSceneManifest']['UISceneConfigurations']
    assert_equal 1, scenes[PHONE].length
    assert File.exist?(File.join(@app, 'PhoneSceneDelegate.swift'))
    assert_equal 1, scenes[CAR].length
  end

  def test_app_delegate_is_preserved_byte_for_byte
    2.times { inject }
    assert_equal APP_DELEGATE, File.read(File.join(@app, 'AppDelegate.swift'))
  end

  def test_replaces_previous_phone_scene_and_removes_old_hook
    info = Xcodeproj::Plist.read_from_path(info_path)
    info['UIApplicationSceneManifest'] = {
      'UIApplicationSupportsMultipleScenes' => true,
      'UISceneConfigurations' => { PHONE => [{ 'UISceneDelegateClassName' => '$(PRODUCT_MODULE_NAME).PhoneSceneDelegate' }] }
    }
    Xcodeproj::Plist.write_to_path(info, info_path)
    project = Xcodeproj::Project.open(File.join(@root, 'ios/App/App.xcodeproj'))
    reference = project.main_group.find_subpath('App').new_reference('PhoneSceneDelegate.swift')
    project.targets.first.add_file_references([reference])
    project.save
    File.write(File.join(@app, 'PhoneSceneDelegate.swift'), 'old delegate')
    hook = <<~SWIFT
      // VOLTICAR_SCENE_CONFIG_BEGIN
      func application(configurationForConnecting session: UISceneSession) {
          let delegate = PhoneSceneDelegate.self
      }
      // VOLTICAR_SCENE_CONFIG_END
    SWIFT
    File.write(File.join(@app, 'AppDelegate.swift'), APP_DELEGATE.sub(/}\n\z/, hook + "}\n"))
    2.times { inject }
    delegate = File.read(File.join(@app, 'AppDelegate.swift'))
    assert_equal APP_DELEGATE, delegate
    refute_equal 'old delegate', File.read(File.join(@app, 'PhoneSceneDelegate.swift'))
    target = Xcodeproj::Project.open(File.join(@root, 'ios/App/App.xcodeproj')).targets.first
    assert_equal 1, target.source_build_phase.files_references.count { |file| file.display_name == 'PhoneSceneDelegate.swift' }
    scenes = Xcodeproj::Plist.read_from_path(info_path)['UIApplicationSceneManifest']['UISceneConfigurations']
    assert_equal 'Main', scenes[PHONE].first['UISceneStoryboardFile']
    assert_equal 1, scenes[CAR].length
  end

  def test_real_capacitor_template_preserves_storyboard_bridge_and_all_callbacks
    root = File.expand_path('../..', __dir__)
    archive = File.join(root, 'node_modules/@capacitor/cli/assets/ios-pods-template.tar.gz')
    original, err, status = Open3.capture3('tar', '-xOf', archive, 'App/App/AppDelegate.swift')
    assert status.success?, err
    File.write(File.join(@app, 'AppDelegate.swift'), original)
    2.times { inject }
    assert_equal original, File.read(File.join(@app, 'AppDelegate.swift'))
    storyboard, err, status = Open3.capture3('tar', '-xOf', archive, 'App/App/Base.lproj/Main.storyboard')
    assert status.success?, err
    assert_equal 1, storyboard.scan('customClass="CAPBridgeViewController"').length
  end

  def test_unknown_phone_scene_stops_injection
    info = Xcodeproj::Plist.read_from_path(info_path)
    info['UIApplicationSceneManifest'] = { 'UISceneConfigurations' => { PHONE => [{ 'UISceneDelegateClassName' => 'OtherPhoneDelegate' }] } }
    Xcodeproj::Plist.write_to_path(info, info_path)
    _, err, status = Open3.capture3(RbConfig.ruby, File.join(@root, 'scripts/inject-ios-carplay.rb'))
    refute status.success?
    assert_includes err, 'cena iPhone nao gerenciada'
    assert_equal info, Xcodeproj::Plist.read_from_path(info_path)
  end

  def test_phone_delegate_never_creates_a_second_bridge
    src = File.read(File.join(File.expand_path('../..', __dir__), 'ios-native/carplay/PhoneSceneDelegate.swift'))
    refute_includes src, 'CAPBridgeViewController('
    assert_equal 1, src.scan('instantiateInitialViewController').length
    assert_match(/if window == nil \{/, src)
    %w[sceneDidBecomeActive openURLContexts continue].each { |hook| assert_includes src, hook }
  end
end
