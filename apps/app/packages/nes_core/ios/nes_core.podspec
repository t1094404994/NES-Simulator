require 'fileutils'

# CocoaPods will not compile sources that live outside the pod. Copy the
# shared C++ core into this directory when the spec is evaluated.
pod_dir = File.realpath(__dir__)
native_root = File.expand_path('../../../../../core/nes/native', pod_dir)
raise "NES native sources not found at #{native_root}" unless File.directory?(native_root)

dest = File.join(pod_dir, 'native_src')
FileUtils.rm_rf(dest)
FileUtils.mkdir_p(dest)
FileUtils.cp_r(File.join(native_root, 'include'), File.join(dest, 'include'))
FileUtils.cp_r(File.join(native_root, 'src'), File.join(dest, 'src'))

Pod::Spec.new do |s|
  s.name             = 'nes_core'
  s.version          = '0.0.1'
  s.summary          = 'NES core FFI plugin.'
  s.description      = 'Compiles the NES Simulator C++ core for iOS.'
  s.homepage         = 'https://www.nes-simulator.com'
  s.license          = { :type => 'Proprietary', :file => '../LICENSE' }
  s.author           = { 'NES Simulator' => 'dev@nes-simulator.com' }
  s.source           = { :path => '.' }
  s.source_files = [
    'Classes/**/*.{h,m,mm,cpp}',
    'native_src/src/controller.cpp',
    'native_src/src/cartridge.cpp',
    'native_src/src/cpu.cpp',
    'native_src/src/system_bus.cpp',
    'native_src/src/ppu_bus.cpp',
    'native_src/src/ppu.cpp',
    'native_src/src/apu.cpp',
    'native_src/src/nes.cpp',
  ]
  s.dependency 'Flutter'
  s.platform = :ios, '15.0'
  s.frameworks = 'AVFoundation'
  s.library = 'c++'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'EXCLUDED_ARCHS[sdk=iphonesimulator*]' => 'i386',
    'CLANG_CXX_LANGUAGE_STANDARD' => 'gnu++17',
    'CLANG_CXX_LIBRARY' => 'libc++',
    'GCC_ENABLE_CPP_EXCEPTIONS' => 'YES',
    'GCC_ENABLE_CPP_RTTI' => 'YES',
    'DEAD_CODE_STRIPPING' => 'NO',
    'HEADER_SEARCH_PATHS' => [
      '"${PODS_TARGET_SRCROOT}/native_src/include"',
      '"${PODS_TARGET_SRCROOT}/native_src/src"',
      '"${PODS_TARGET_SRCROOT}/../src"',
    ].join(' '),
  }
  s.swift_version = '5.0'
end
