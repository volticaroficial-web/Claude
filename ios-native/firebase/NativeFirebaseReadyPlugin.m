#import <Foundation/Foundation.h>
#import <Capacitor/Capacitor.h>

CAP_PLUGIN(NativeFirebaseReadyPlugin, "NativeFirebaseReady",
  CAP_PLUGIN_METHOD(isReady, CAPPluginReturnPromise);
  CAP_PLUGIN_METHOD(getToken, CAPPluginReturnPromise);
)