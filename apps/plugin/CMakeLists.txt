# PedalSA.asi for GTA San Andreas 1.0 US (32-bit).
#
# Needs a plugin-sdk checkout: -DPLUGIN_SDK_DIR=<path> or the PLUGIN_SDK_DIR
# environment variable. The SDK's static library is built here from its
# sources, so no separate SDK build step is needed.
#
#   Windows, Visual Studio 2022:
#     cmake -S apps/plugin -B build/plugin -A Win32 -DPLUGIN_SDK_DIR=C:/dev/plugin-sdk
#     cmake --build build/plugin --config Release
#   Linux or macOS, clang + MinGW (see scripts/build-plugin.sh):
#     cmake -S apps/plugin -B build/plugin -G Ninja \
#       -DCMAKE_TOOLCHAIN_FILE=apps/plugin/cmake/toolchain-clang-mingw-i686.cmake \
#       -DPLUGIN_SDK_DIR=/path/to/plugin-sdk -DCMAKE_BUILD_TYPE=Release
cmake_minimum_required(VERSION 3.21)
project(PedalSA LANGUAGES C CXX)

set(PLUGIN_SDK_DIR "$ENV{PLUGIN_SDK_DIR}" CACHE PATH "plugin-sdk checkout (github.com/DK22Pac/plugin-sdk)")
if(NOT EXISTS "${PLUGIN_SDK_DIR}/plugin_sa/plugin_sa.h")
  message(FATAL_ERROR "plugin-sdk not found. Pass -DPLUGIN_SDK_DIR=<path to plugin-sdk>.")
endif()

if(NOT CMAKE_SIZEOF_VOID_P EQUAL 4)
  message(FATAL_ERROR "GTA San Andreas is 32-bit: configure for Win32 (-A Win32) or use the i686 toolchain file.")
endif()

include(cmake/plugin-sdk-sa.cmake)

add_library(PedalSA SHARED
  src/main.cpp
  src/hud.cpp
  src/settings.cpp
  src/udp_receiver.cpp
)
set_target_properties(PedalSA PROPERTIES PREFIX "" SUFFIX ".asi")
target_include_directories(PedalSA PRIVATE src)
target_link_libraries(PedalSA PRIVATE plugin_sdk_sa ws2_32)

if(MSVC)
  set_property(TARGET PedalSA PROPERTY MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
else()
  target_sources(PedalSA PRIVATE src/mingw_compat.cpp)
  # One self-contained .asi: no MinGW runtime DLLs next to the game.
  target_link_options(PedalSA PRIVATE -static -static-libgcc -static-libstdc++)
endif()

install(TARGETS PedalSA RUNTIME DESTINATION . LIBRARY DESTINATION .)
install(FILES PedalSA.ini DESTINATION .)
