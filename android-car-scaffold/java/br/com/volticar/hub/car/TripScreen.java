package br.com.volticar.hub.car;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.model.Action;
import androidx.car.app.model.ListTemplate;
import androidx.car.app.model.Template;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Executors;

/** Last trip saved in the phone, charging stops in road order. */
public final class TripScreen extends Screen {
    private List<CarApi.Place> items = null;
    private String title = "Minha viagem";
    private String message = "";

    public TripScreen(@NonNull CarContext ctx) {
        super(ctx);
        Executors.newSingleThreadExecutor().execute(() -> {
            List<CarApi.Place> r = new ArrayList<>(); String t = "Minha viagem"; String m;
            try {
                CarApi.Trip trip = CarApi.trip(getCarContext());
                if (trip == null) m = "Nenhuma viagem salva. Planeje e salve no celular (entre na sua conta).";
                else { r.addAll(trip.stops); r.add(trip.dest); t = trip.name; m = ""; }
            } catch (Exception e) { m = "Sem conexão. Tente novamente."; }
            final List<CarApi.Place> fr = r; final String ft = t, fm = m;
            getCarContext().getMainExecutor().execute(() -> { items = fr; title = ft; message = fm; invalidate(); });
        });
    }

    @NonNull @Override
    public Template onGetTemplate() {
        ListTemplate.Builder b = new ListTemplate.Builder().setTitle(title).setHeaderAction(Action.BACK);
        if (items == null) b.setLoading(true);
        else b.setSingleList(CarUi.placeList(getCarContext(), items, message, false));
        return b.build();
    }
}
