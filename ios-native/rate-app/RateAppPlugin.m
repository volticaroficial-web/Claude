#import <Foundation/Foundation.h>
#import <Capacitor/Capacitor.h>

// Registra o plugin no runtime do Capacitor (obrigatório para plugins Swift).
CAP_PLUGIN(RateAppPlugin, "RateApp",
           CAP_PLUGIN_METHOD(requestReview, CAPPluginReturnPromise);
)
