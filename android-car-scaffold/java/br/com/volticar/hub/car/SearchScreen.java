package br.com.volticar.hub.car;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.model.Action;
import androidx.car.app.model.SearchTemplate;
import androidx.car.app.model.Template;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Executors;

/** Search by city or station name (keyboard/voice is limited by the car while driving). */
public final class SearchScreen extends Screen {
    private List<CarApi.Place> results = new ArrayList<>();
    private boolean loading = false;
    private String message = "Digite ao menos 2 letras";

    public SearchScreen(@NonNull CarContext ctx) { super(ctx); }

    private void search(String q) {
        if (q == null || q.trim().length() < 2) return;
        loading = true; invalidate();
        Executors.newSingleThreadExecutor().execute(() -> {
            List<CarApi.Place> r = new ArrayList<>(); String m;
            try { r = CarApi.stations(null, null, q.trim()); m = "Nenhum posto encontrado"; }
            catch (Exception e) { m = "Sem conexão. Tente novamente."; }
            final List<CarApi.Place> fr = r; final String fm = m;
            getCarContext().getMainExecutor().execute(() -> { results = fr; message = fm; loading = false; invalidate(); });
        });
    }

    @NonNull @Override
    public Template onGetTemplate() {
        SearchTemplate.Builder b = new SearchTemplate.Builder(new SearchTemplate.SearchCallback() {
            @Override public void onSearchTextChanged(@NonNull String text) { }
            @Override public void onSearchSubmitted(@NonNull String text) { search(text); }
        }).setHeaderAction(Action.BACK).setSearchHint("Cidade ou nome do posto").setShowKeyboardByDefault(false);
        if (loading) b.setLoading(true);
        else b.setItemList(CarUi.placeList(getCarContext(), results, message, false));
        return b.build();
    }
}
