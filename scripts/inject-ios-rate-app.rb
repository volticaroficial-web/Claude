#!/usr/bin/env ruby
# Adiciona o plugin Capacitor "RateApp" (SKStoreReviewController) ao target
# principal do projeto Xcode gerado pelo Capacitor.
require 'xcodeproj'
require 'fileutils'

ROOT      = File.expand_path('..', __dir__)
PROJ_PATH = File.join(ROOT, 'ios/App/App.xcodeproj')
APP_DIR   = File.join(ROOT, 'ios/App/App')
SRC       = File.join(ROOT, 'ios-native/rate-app')

abort("Projeto Xcode nao encontrado em #{PROJ_PATH}") unless File.directory?(PROJ_PATH)

project = Xcodeproj::Project.open(PROJ_PATH)
app_target = project.targets.find { |t| t.name == 'App' } or abort('Target App nao encontrado')
app_group = project.main_group.find_subpath('App', true)

%w[RateAppPlugin.swift RateAppPlugin.m].each do |name|
  dst = File.join(APP_DIR, name)
  FileUtils.cp(File.join(SRC, name), dst)
  ref = app_group.files.find { |f| f.display_name == name } || app_group.new_reference(dst)
  app_target.add_file_references([ref]) unless app_target.source_build_phase.files_references.include?(ref)
end

project.save
puts 'OK: RateAppPlugin adicionado ao target App'
