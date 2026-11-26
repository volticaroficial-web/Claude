package br.com.volticar.hub.car;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.model.Action;
import androidx.car.app.model.Pane;
import androidx.car.app.model.PaneTemplate;
import androidx.car.app.model.Row;
import androidx.car.app.model.Template;

import java.util.Locale;

/** Station details. Navigation starts only from the explicit "Navegar" action. */
public final class DetailScreen extends Screen {
    private final CarApi.Place place;

    public DetailScreen(@NonNull CarContext ctx, @NonNull CarApi.Place place) { super(ctx); this.place = place; }

    private static Row row(String title, String text) { return new Row.Builder().setTitle(title).addText(text).build(); }

    @NonNull @Override
    public Template onGetTemplate() {
        Pane.Builder pane = new Pane.Builder()
            .addRow(row("Endereço", place.address != null && !place.address.isEmpty() ? place.address : "Endereço não informado"))
            .addRow(row("Distância", place.distanceKm != null ? String.format(Locale.forLanguageTag("pt-BR"), "%.1f km", place.distanceKm) : "Distância indisponível"))
            .addRow(row("Potência", place.powerKw != null ? String.format(Locale.forLanguageTag("pt-BR"), "%.0f kW", place.powerKw) : "Potência não informada"))
            .addRow(row("Conectores", place.connectors.isEmpty() ? "Conector não informado" : String.join(", ", place.connectors)))
            .addAction(new Action.Builder().setTitle("Navegar").setFlags(Action.FLAG_PRIMARY)
                .setOnClickListener(() -> CarUi.navigate(getCarContext(), place.lat, place.lng)).build());
        return new PaneTemplate.Builder(pane.build()).setTitle(place.title).setHeaderAction(Action.BACK).build();
    }
}
