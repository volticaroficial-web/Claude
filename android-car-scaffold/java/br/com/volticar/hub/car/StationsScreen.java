package br.com.volticar.hub.car;

import android.Manifest;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationManager;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.model.Action;
import androidx.car.app.model.ActionStrip;
import androidx.car.app.model.PlaceListMapTemplate;
import androidx.car.app.model.Template;
import androidx.core.content.ContextCompat;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Executors;

/** Home: nearest charging stations on the map. */
public final class StationsScreen extends Screen {
    private List<CarApi.Place> places = null;
    private String message = "Carregando postos…";

    public StationsScreen(@NonNull CarContext ctx) { super(ctx); load(); }

    private Location lastLocation() {
        if (ContextCompat.checkSelfPermission(getCarContext(), Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED
            && ContextCompat.checkSelfPermission(getCarContext(), Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) return null;
        LocationManager lm = getCarContext().getSystemService(LocationManager.class);
        Location best = null;
        for (String provider : lm.getProviders(true)) {
            @SuppressWarnings("MissingPermission") Location l = lm.getLastKnownLocation(provider);
            if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
        }
        return best;
    }

    private void load() {
        Executors.newSingleThreadExecutor().execute(() -> {
            Location loc = lastLocation();
            List<CarApi.Place> result = new ArrayList<>();
            String msg;
            if (loc == null) msg = "Permita a localização no celular para ver postos próximos. Use Buscar.";
            else {
                try { result = CarApi.stations(loc.getLatitude(), loc.getLongitude(), null); msg = "Nenhum posto cadastrado por perto. Use Buscar."; }
                catch (Exception e) { msg = "Sem conexão. Tente novamente."; }
            }
            final List<CarApi.Place> r = result; final String m = msg;
            getCarContext().getMainExecutor().execute(() -> { places = r; message = m; invalidate(); });
        });
    }

    @NonNull @Override
    public Template onGetTemplate() {
        PlaceListMapTemplate.Builder b = new PlaceListMapTemplate.Builder()
            .setTitle("Postos perto de você")
            .setCurrentLocationEnabled(true)
            .setActionStrip(new ActionStrip.Builder()
                .addAction(new Action.Builder().setTitle("Buscar")
                    .setOnClickListener(() -> getScreenManager().push(new SearchScreen(getCarContext()))).build())
                .addAction(new Action.Builder().setTitle("Minha viagem")
                    .setOnClickListener(() -> getScreenManager().push(new TripScreen(getCarContext()))).build())
                .build());
        if (places == null) b.setLoading(true);
        else b.setItemList(CarUi.placeList(getCarContext(), places, message, true));
        return b.build();
    }
}
