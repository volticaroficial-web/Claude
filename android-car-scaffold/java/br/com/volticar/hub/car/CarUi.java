package br.com.volticar.hub.car;

import android.content.Intent;
import android.net.Uri;

import androidx.car.app.CarContext;
import androidx.car.app.ScreenManager;
import androidx.car.app.model.CarLocation;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.Metadata;
import androidx.car.app.model.Place;
import androidx.car.app.model.PlaceMarker;
import androidx.car.app.model.Row;

import java.util.List;

final class CarUi {
    /** Hands navigation to the car's map app (Google Maps, Waze...). */
    static void navigate(CarContext ctx, double lat, double lng) {
        ctx.startCarApp(new Intent(CarContext.ACTION_NAVIGATE, Uri.parse("geo:" + lat + "," + lng)));
    }

    static ItemList placeList(CarContext ctx, List<CarApi.Place> places, String empty, boolean markers) {
        ItemList.Builder b = new ItemList.Builder().setNoItemsMessage(empty);
        for (CarApi.Place p : places) {
            Row.Builder r = new Row.Builder().setTitle(p.title).addText(p.subtitle)
                .setOnClickListener(() -> ctx.getCarService(ScreenManager.class).push(new DetailScreen(ctx, p)));
            if (markers) r.setMetadata(new Metadata.Builder().setPlace(
                new Place.Builder(CarLocation.create(p.lat, p.lng)).setMarker(new PlaceMarker.Builder().build()).build()).build());
            b.addItem(r.build());
        }
        return b.build();
    }
}
