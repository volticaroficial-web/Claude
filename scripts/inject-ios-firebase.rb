#!/usr/bin/env ruby
# Adiciona o plugin Capacitor "NativeFirebaseReady" (FCM no iOS) ao target
# principal do Xcode e garante o pod FirebaseMessaging no Podfile.
require 'xcodeproj'
require 'fileutils'

ROOT      = File.expand_path('..', __dir__)
PROJ_PATH = File.join(ROOT, 'ios/App/App.xcodeproj')
APP_DIR   = File.join(ROOT, 'ios/App/App')
PODFILE   = File.join(ROOT, 'ios/App/Podfile')
SRC       = File.join(ROOT, 'ios-native/firebase')
ENTITLEMENTS = File.join(APP_DIR, 'App.entitlements')
APP_DELEGATE = File.join(APP_DIR, 'AppDelegate.swift')

abort("Projeto Xcode nao encontrado em #{PROJ_PATH}") unless File.directory?(PROJ_PATH)

project = Xcodeproj::Project.open(PROJ_PATH)
app_target = project.targets.find { |t| t.name == 'App' } or abort('Target App nao encontrado')
app_group = project.main_group.find_subpath('App', true)

files = %w[NativeFirebaseReadyPlugin.swift NativeFirebaseReadyPlugin.m]
files << 'GoogleService-Info.plist' if File.exist?(File.join(APP_DIR, 'GoogleService-Info.plist'))

files.each do |name|
  src = File.join(SRC, name)
  dst = File.join(APP_DIR, name)
  FileUtils.cp(src, dst) if File.exist?(src)
  abort("Arquivo ausente: #{dst}") unless File.exist?(dst)
  ref = app_group.files.find { |f| f.display_name == name } || app_group.new_reference(dst)
  if name.end_with?('.plist')
    unless app_target.resources_build_phase.files_references.include?(ref)
      app_target.add_resources([ref])
    end
  else
    unless app_target.source_build_phase.files_references.include?(ref)
      app_target.add_file_references([ref])
    end
  end
end

project.save

# Capacitor 7/8: o plugin Swift precisa declarar conformidade com
# CAPBridgedPlugin, senão o bridge responde "not implemented on ios".
plugin_swift = File.join(APP_DIR, 'NativeFirebaseReadyPlugin.swift')
plugin_source = File.read(plugin_swift)
unless plugin_source.include?('CAPBridgedPlugin') && plugin_source.include?('let jsName = "NativeFirebaseReady"')
  abort('NativeFirebaseReadyPlugin.swift nao esta no formato CAPBridgedPlugin (Capacitor 7/8)')
end

# O Capacitor Push Notifications depende destes callbacks do UIApplicationDelegate
# para transformar o retorno nativo da APNs no evento JavaScript `registration`.
# Sem eles, PushNotifications.register() termina sem erro, mas nenhum token chega
# ao app — exatamente o comportamento observado em aparelhos iOS.
abort("AppDelegate.swift ausente em #{APP_DELEGATE}") unless File.exist?(APP_DELEGATE)
app_delegate = File.read(APP_DELEGATE)
unless app_delegate.include?('capacitorDidRegisterForRemoteNotifications')
  class_end = app_delegate.rindex('}')
  abort('Nao consegui localizar o fim da classe AppDelegate') unless class_end

  callbacks = <<~SWIFT

      // VOLTICAR_APNS_CALLBACKS_BEGIN
      // Encaminha o token/erro da APNs ao plugin @capacitor/push-notifications.
      func application(_ application: UIApplication,
                       didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
          NotificationCenter.default.post(
              name: .capacitorDidRegisterForRemoteNotifications,
              object: deviceToken
          )
      }

      func application(_ application: UIApplication,
                       didFailToRegisterForRemoteNotificationsWithError error: Error) {
          NotificationCenter.default.post(
              name: .capacitorDidFailToRegisterForRemoteNotifications,
              object: error
          )
      }
      // VOLTICAR_APNS_CALLBACKS_END
  SWIFT

  app_delegate.insert(class_end, callbacks)
  File.write(APP_DELEGATE, app_delegate)
end

patched_delegate = File.read(APP_DELEGATE)
%w[capacitorDidRegisterForRemoteNotifications capacitorDidFailToRegisterForRemoteNotifications].each do |callback|
  abort("Callback APNs ausente no AppDelegate: #{callback}") unless patched_delegate.include?(callback)
end

# Falha cedo se o plugin não estiver realmente compilado no target. Apenas
# copiar os arquivos para a pasta não é suficiente para o Capacitor encontrá-lo.
compiled_names = app_target.source_build_phase.files_references.map(&:display_name)
files.first(2).each do |name|
  abort("#{name} nao entrou em Compile Sources do target App") unless compiled_names.include?(name)
end

# GoogleService-Info.plist precisa estar em Copy Bundle Resources; sem isso o
# app compila mas o Firebase nunca inicializa no aparelho (sem token FCM).
resource_names = app_target.resources_build_phase.files_references.map(&:display_name)
unless resource_names.include?('GoogleService-Info.plist')
  abort('GoogleService-Info.plist nao entrou em Copy Bundle Resources do target App')
end

# O projeto iOS é recriado no CI. Portanto a capability de Push Notifications
# também precisa ser recriada em todo build; sem aps-environment o iOS aceita a
# permissão, mas nunca entrega um token APNs/FCM ao aplicativo.
File.write(ENTITLEMENTS, <<~PLIST)
  <?xml version="1.0" encoding="UTF-8"?>
  <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
  <plist version="1.0">
  <dict>
    <key>aps-environment</key>
    <string>production</string>
  </dict>
  </plist>
PLIST

app_target.build_configurations.each do |configuration|
  configuration.build_settings['CODE_SIGN_ENTITLEMENTS'] = 'App/App.entitlements'
end
project.save

podfile = File.read(PODFILE)
unless podfile.include?('FirebaseMessaging')
  patched = podfile.sub(/^(\s*)target 'App' do\s*$/) do
    indent = Regexp.last_match(1)
    "#{indent}target 'App' do\n#{indent}  pod 'FirebaseMessaging'\n"
  end
  abort('Nao consegui inserir o pod FirebaseMessaging no Podfile') if patched == podfile
  File.write(PODFILE, patched)
end

puts 'OK: callbacks APNs + NativeFirebaseReadyPlugin (iOS) + Push capability + pod FirebaseMessaging'