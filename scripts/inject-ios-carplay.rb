#!/usr/bin/env ruby
# Run after Firebase injection, which recreates App.entitlements in the CI.
# Idempotent: re-running never duplicates files, references or scenes.
require 'xcodeproj'
require 'fileutils'

root = File.expand_path('..', __dir__)
project_path = File.join(root, 'ios/App/App.xcodeproj')
app_dir = File.join(root, 'ios/App/App')
info_path = File.join(app_dir, 'Info.plist')
entitlements_path = File.join(app_dir, 'App.entitlements')
delegates = %w[PhoneSceneDelegate.swift CarPlaySceneDelegate.swift]
sources = delegates.map { |name| File.join(root, 'ios-native/carplay', name) }

([project_path, info_path] + sources).each do |path|
  abort("CarPlay: arquivo/projeto ausente: #{path}") unless File.exist?(path)
end

project = Xcodeproj::Project.open(project_path)
target = project.targets.find { |candidate| candidate.name == 'App' }
abort('CarPlay: target App nao encontrado') unless target
group = project.main_group.find_subpath('App', true)

references = delegates.zip(sources).map do |name, source|
  destination = File.join(app_dir, name)
  FileUtils.cp(source, destination)
  reference = group.files.find { |file| file.display_name == name } || group.new_reference(destination)
  target.add_file_references([reference]) unless target.source_build_phase.files_references.include?(reference)
  reference
end

# Merge rather than overwrite: preserve Push and any other existing capability.
entitlements = File.exist?(entitlements_path) ? Xcodeproj::Plist.read_from_path(entitlements_path) : {}
entitlements['com.apple.developer.carplay-charging'] = true
Xcodeproj::Plist.write_to_path(entitlements, entitlements_path)
target.build_configurations.each do |configuration|
  configuration.build_settings['CODE_SIGN_ENTITLEMENTS'] = 'App/App.entitlements'
end

info = Xcodeproj::Plist.read_from_path(info_path)
manifest = info['UIApplicationSceneManifest'] ||= {}
# Apple's documented CarPlay layout: scene lifecycle for the whole app, one
# phone scene + one CarPlay template scene. UIKit only falls back to the
# AppDelegate window when NO scene manifest exists, so the phone scene is
# mandatory once CarPlay is declared (missing it = black screen).
manifest['UIApplicationSupportsMultipleScenes'] = true
configurations = manifest['UISceneConfigurations'] ||= {}

abort('CarPlay: template sem Main.storyboard; interrompendo') unless info['UIMainStoryboardFile'] == 'Main'
phone_scenes = configurations['UIWindowSceneSessionRoleApplication'] || []
abort('CarPlay: cena iPhone nao gerenciada; migracao manual necessaria') unless phone_scenes.all? { |scene| scene['UISceneDelegateClassName'].to_s.end_with?('.PhoneSceneDelegate') }
# UIKit creates the window from Main.storyboard -> the single CAPBridgeViewController.
configurations['UIWindowSceneSessionRoleApplication'] = [{
  'UISceneClassName' => 'UIWindowScene',
  'UISceneConfigurationName' => 'Default Configuration',
  'UISceneDelegateClassName' => '$(PRODUCT_MODULE_NAME).PhoneSceneDelegate',
  'UISceneStoryboardFile' => 'Main'
}]

car_scenes = configurations['CPTemplateApplicationSceneSessionRoleApplication'] ||= []
car_scenes.reject! { |scene| scene['UISceneConfigurationName'] == 'CarPlay' }
car_scenes << {
  'UISceneClassName' => 'CPTemplateApplicationScene',
  'UISceneConfigurationName' => 'CarPlay',
  'UISceneDelegateClassName' => '$(PRODUCT_MODULE_NAME).CarPlaySceneDelegate'
}
Xcodeproj::Plist.write_to_path(info, info_path)
project.save

# Remove only our old marked hook. UIKit resolves both delegates from the plist;
# the original AppDelegate callbacks (Push, URLs, lifecycle) remain unchanged.
app_delegate_path = File.join(app_dir, 'AppDelegate.swift')
abort("CarPlay: AppDelegate.swift ausente: #{app_delegate_path}") unless File.exist?(app_delegate_path)
app_delegate = File.read(app_delegate_path)
app_delegate = app_delegate.gsub(/^[ \t]*\/\/ VOLTICAR_SCENE_CONFIG_BEGIN\n.*?^[ \t]*\/\/ VOLTICAR_SCENE_CONFIG_END\n/m, '')
abort('CarPlay: hook de cenas nao gerenciado; interrompendo') if app_delegate.include?('configurationForConnecting')
File.write(app_delegate_path, app_delegate)

references.each do |reference|
  abort("CarPlay: #{reference.display_name} fora de Compile Sources") unless target.source_build_phase.files_references.include?(reference)
end
puts 'OK: cena iPhone (Main.storyboard, bridge unico) + cena CarPlay EV Charging; AppDelegate, Push e capabilities preservados'
