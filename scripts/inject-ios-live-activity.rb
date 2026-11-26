#!/usr/bin/env ruby
# Injeta a Widget Extension "VoltiCarObdWidgetExtension" no projeto Xcode
# gerado pelo Capacitor (ios/App/App.xcodeproj) e adiciona os arquivos
# nativos do plugin Capacitor VoltiCarLiveActivity ao target principal App.
require 'xcodeproj'
require 'fileutils'

ROOT       = File.expand_path('..', __dir__)
PROJ_PATH  = File.join(ROOT, 'ios/App/App.xcodeproj')
APP_DIR    = File.join(ROOT, 'ios/App/App')
SRC        = File.join(ROOT, 'ios-native/live-activity')
WIDGET_NAME = 'VoltiCarObdWidgetExtension'
WIDGET_DIR  = File.join(ROOT, "ios/App/#{WIDGET_NAME}")
BUNDLE_ID   = ENV['BUNDLE_ID'] || 'br.com.volticar.hub'

abort("Projeto Xcode nao encontrado em #{PROJ_PATH}") unless File.directory?(PROJ_PATH)

project = Xcodeproj::Project.open(PROJ_PATH)
app_target = project.targets.find { |t| t.name == 'App' } or abort('Target App nao encontrado')

# 1) Arquivos do plugin Capacitor no target App
FileUtils.mkdir_p(APP_DIR)
plugin_files = {
  'VoltiCarObdAttributes.swift'      => File.join(SRC, 'VoltiCarObdAttributes.swift'),
  'VoltiCarLiveActivityPlugin.swift' => File.join(SRC, 'VoltiCarLiveActivityPlugin.swift'),
  'VoltiCarLiveActivityPlugin.m'     => File.join(SRC, 'VoltiCarLiveActivityPlugin.m'),
}
app_group = project.main_group.find_subpath('App', true)
plugin_files.each do |name, src|
  dst = File.join(APP_DIR, name)
  FileUtils.cp(src, dst)
  existing = app_group.files.find { |f| f.display_name == name }
  ref = existing || app_group.new_reference(dst)
  already = app_target.source_build_phase.files_references.include?(ref)
  app_target.add_file_references([ref]) unless already
end

# 2) Target da Widget Extension
widget_target = project.targets.find { |t| t.name == WIDGET_NAME }
created_target = widget_target.nil?
if created_target
  widget_target = project.new_target(:app_extension, WIDGET_NAME, :ios, '16.1', project.products_group, :swift)
end

widget_target.build_configurations.each do |cfg|
  s = cfg.build_settings
  s['PRODUCT_BUNDLE_IDENTIFIER']  = "#{BUNDLE_ID}.obdwidget"
  s['PRODUCT_NAME']               = '$(TARGET_NAME)'
  s['SWIFT_VERSION']              = '5.0'
  s['IPHONEOS_DEPLOYMENT_TARGET'] = '16.1'
  s['TARGETED_DEVICE_FAMILY']     = '1,2'
  s['SKIP_INSTALL']               = 'YES'
  s['INFOPLIST_FILE']             = "#{WIDGET_NAME}/Info.plist"
  s['GENERATE_INFOPLIST_FILE']    = 'NO'
  s['CODE_SIGN_STYLE']            = 'Automatic'
  s['DEVELOPMENT_TEAM']           = ENV['APPLE_TEAM_ID'] if ENV['APPLE_TEAM_ID']
  s['LD_RUNPATH_SEARCH_PATHS']    = '$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks'
  s['CURRENT_PROJECT_VERSION']    = '1'
  s['MARKETING_VERSION']          = '1.0'
end

# 3) Arquivos da widget
FileUtils.mkdir_p(WIDGET_DIR)
widget_files = {
  'VoltiCarObdWidgetBundle.swift' => File.join(SRC, 'Widget/VoltiCarObdWidgetBundle.swift'),
  'VoltiCarObdWidget.swift'       => File.join(SRC, 'Widget/VoltiCarObdWidget.swift'),
  'VoltiCarObdAttributes.swift'   => File.join(SRC, 'VoltiCarObdAttributes.swift'),
  'Info.plist'                    => File.join(SRC, 'Widget/Info.plist'),
}
widget_files.each { |name, src| FileUtils.cp(src, File.join(WIDGET_DIR, name)) }

widget_group = project.main_group.find_subpath(WIDGET_NAME, true)
widget_group.set_source_tree('<group>')
widget_group.set_path(WIDGET_NAME)

widget_files.keys.each do |name|
  full = File.join(WIDGET_DIR, name)
  existing = widget_group.files.find { |f| f.display_name == name }
  ref = existing || widget_group.new_reference(full)
  next if name == 'Info.plist'
  already = widget_target.source_build_phase.files_references.include?(ref)
  widget_target.add_file_references([ref]) unless already
end

# 4) Embed extension no App target
embed_phase = app_target.copy_files_build_phases.find { |p| p.symbol_dst_subfolder_spec == :plug_ins }
embed_phase ||= app_target.new_copy_files_build_phase('Embed App Extensions').tap do |p|
  p.symbol_dst_subfolder_spec = :plug_ins
end
product_ref = widget_target.product_reference
unless embed_phase.files_references.include?(product_ref)
  bf = embed_phase.add_file_reference(product_ref)
  bf.settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }
end
unless app_target.dependencies.any? { |d| d.target == widget_target }
  app_target.add_dependency(widget_target)
end

# 5) Info.plist do App: NSSupportsLiveActivities
plist_path = File.join(APP_DIR, 'Info.plist')
if File.exist?(plist_path)
  system('/usr/libexec/PlistBuddy', '-c',
         'Add :NSSupportsLiveActivities bool true', plist_path) ||
    system('/usr/libexec/PlistBuddy', '-c',
           'Set :NSSupportsLiveActivities true', plist_path)
end

project.save
puts "OK: Widget Extension '#{WIDGET_NAME}' (created=#{created_target})"
