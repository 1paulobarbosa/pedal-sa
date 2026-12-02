# Builds plugin-sdk's GTA San Andreas library (plugin_sa + shared) as a static
# target, with the same sources, include paths and defines as the SDK's own
# premake script (tools/premake/premake5.lua, project "Plugin_SA").

file(GLOB_RECURSE PLUGIN_SDK_SA_SOURCES CONFIGURE_DEPENDS
  "${PLUGIN_SDK_DIR}/plugin_sa/*.cpp"
  "${PLUGIN_SDK_DIR}/shared/*.cpp"
  "${PLUGIN_SDK_DIR}/hooking/*.cpp"
  "${PLUGIN_SDK_DIR}/safetyhook/*.cpp"
  "${PLUGIN_SDK_DIR}/safetyhook/*.c"
)

add_library(plugin_sdk_sa STATIC ${PLUGIN_SDK_SA_SOURCES})

target_include_directories(plugin_sdk_sa SYSTEM PUBLIC
  "${PLUGIN_SDK_DIR}/plugin_sa"
  "${PLUGIN_SDK_DIR}/plugin_sa/game_sa"
  "${PLUGIN_SDK_DIR}/plugin_sa/game_sa/enums"
  "${PLUGIN_SDK_DIR}/plugin_sa/game_sa/rw"
  "${PLUGIN_SDK_DIR}/safetyhook"
  "${PLUGIN_SDK_DIR}/shared"
  "${PLUGIN_SDK_DIR}/shared/game"
  "${PLUGIN_SDK_DIR}/shared/dxsdk"
)

target_compile_definitions(plugin_sdk_sa PUBLIC
  GTASA
  PLUGIN_SGV_10US
  RW
  _DX9_SDK_INSTALLED
  _CRT_SECURE_NO_WARNINGS
  _CRT_NON_CONFORMING_SWPRINTFS
  _SILENCE_CXX17_CODECVT_HEADER_DEPRECATION_WARNING
)

if(MSVC)
  target_compile_options(plugin_sdk_sa PUBLIC
    $<$<COMPILE_LANGUAGE:CXX>:/std:c++latest>
    /sdl-
    /MP
    /wd4073
  )
  set_property(TARGET plugin_sdk_sa PROPERTY MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
  target_compile_definitions(plugin_sdk_sa PUBLIC _MBCS)
else()
  target_compile_options(plugin_sdk_sa PUBLIC
    $<$<COMPILE_LANGUAGE:CXX>:-std=c++2b>
    $<$<COMPILE_LANGUAGE:CXX>:-fpermissive>
    -fcommon
    -fms-extensions
    -Wno-invalid-offsetof
    -Wno-microsoft-include
    -Wno-builtin-macro-redefined
    -D__cpp_concepts=202202L
  )
endif()
