#import <Foundation/Foundation.h>
#import <Capacitor/Capacitor.h>

// Registro do plugin Capacitor. O nome DEVE bater com o usado no JS
// (`Capacitor.registerPlugin<T>("VoltiCarLiveActivity")`).
CAP_PLUGIN(VoltiCarLiveActivityPlugin, "VoltiCarLiveActivity",
    CAP_PLUGIN_METHOD(isSupported, CAPPluginReturnPromise);
    CAP_PLUGIN_METHOD(start,       CAPPluginReturnPromise);
    CAP_PLUGIN_METHOD(update,      CAPPluginReturnPromise);
    CAP_PLUGIN_METHOD(end,         CAPPluginReturnPromise);
)