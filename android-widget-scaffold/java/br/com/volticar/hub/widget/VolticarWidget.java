package br.com.volticar.hub.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

import br.com.volticar.hub.R;

/**
 * Widget de tela inicial do VoltiCar.
 *
 * Lê dados gravados pelo plugin Capacitor "Preferences" (mesma API que o app
 * web usa via @capacitor/preferences). A chave default do plugin é
 * "CapacitorStorage".
 *
 * Toque no widget abre o app na rota OBD do veículo selecionado.
 */
public class VolticarWidget extends AppWidgetProvider {
    private static final String PREFS = "CapacitorStorage";
    private static final String KEY_VALUE = "widget_value";
    private static final String KEY_LABEL = "widget_label";
    private static final String KEY_VEHICLE = "widget_vehicle";
    private static final String KEY_UPDATED = "widget_updated";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String value   = p.getString(KEY_VALUE, "—");
        String label   = p.getString(KEY_LABEL, "VoltiCar");
        String vehicle = p.getString(KEY_VEHICLE, "Conecte o ELM327");
        String updated = p.getString(KEY_UPDATED, "");

        for (int id : ids) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.volticar_widget);
            v.setTextViewText(R.id.widget_value, value);
            v.setTextViewText(R.id.widget_label, label);
            v.setTextViewText(R.id.widget_vehicle, vehicle);
            v.setTextViewText(R.id.widget_updated, updated);

            // Abre o app ao tocar
            Intent launch = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
            if (launch != null) {
                PendingIntent pi = PendingIntent.getActivity(
                    ctx, 0, launch,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                v.setOnClickPendingIntent(R.id.widget_value, pi);
            }
            mgr.updateAppWidget(id, v);
        }
    }

    /** Helper p/ forçar atualização (chamado quando JS escreve novos valores). */
    public static void requestUpdate(Context ctx) {
        Intent intent = new Intent(ctx, VolticarWidget.class);
        intent.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
        int[] ids = AppWidgetManager.getInstance(ctx)
            .getAppWidgetIds(new ComponentName(ctx, VolticarWidget.class));
        intent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
        ctx.sendBroadcast(intent);
    }
}
