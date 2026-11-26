package br.com.volticar.hub.car;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;

/** Small HTTP client for the car screens. Runs on a background thread only. */
final class CarApi {
    static final String BASE = "https://hub.volticar.com.br";

    static final class Place {
        final String title; final String subtitle; final double lat; final double lng;
        /** Optional details; null/empty = not informed (never invented). */
        String address; Double distanceKm; Double powerKw; final List<String> connectors = new ArrayList<>();
        Place(String title, String subtitle, double lat, double lng) { this.title = title; this.subtitle = subtitle; this.lat = lat; this.lng = lng; }
    }

    static final class Trip {
        final String name; final List<Place> stops = new ArrayList<>(); Place dest;
        Trip(String name) { this.name = name; }
    }

    private static String get(String path, String token) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(BASE + path).openConnection();
        c.setConnectTimeout(8000); c.setReadTimeout(8000);
        if (token != null) c.setRequestProperty("Authorization", "Bearer " + token);
        int code = c.getResponseCode();
        if (code == 401) return null;
        if (code != 200) throw new Exception("HTTP " + code);
        StringBuilder sb = new StringBuilder();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"))) {
            String line; while ((line = r.readLine()) != null) sb.append(line);
        }
        return sb.toString();
    }

    static List<Place> stations(Double lat, Double lng, String query) throws Exception {
        String path = "/api/car/stations?" + (query != null
            ? "q=" + Uri.encode(query)
            : "lat=" + lat + "&lng=" + lng);
        JSONArray arr = new JSONObject(get(path, null)).getJSONArray("stations");
        List<Place> out = new ArrayList<>();
        for (int i = 0; i < arr.length(); i++) {
            JSONObject s = arr.getJSONObject(i);
            Place p = new Place(s.getString("name"), s.getString("subtitle"), s.getDouble("lat"), s.getDouble("lng"));
            p.address = s.isNull("address") ? null : s.optString("address", null);
            p.distanceKm = s.isNull("distanceKm") ? null : s.getDouble("distanceKm");
            p.powerKw = s.isNull("powerKw") ? null : s.getDouble("powerKw");
            JSONArray cs = s.optJSONArray("connectors");
            if (cs != null) for (int j = 0; j < cs.length(); j++) p.connectors.add(cs.getString(j));
            out.add(p);
        }
        return out;
    }

    /** Returns null when signed out or no saved trip. */
    static Trip trip(Context ctx) throws Exception {
        SharedPreferences p = ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
        String token = p.getString("vc_car_token", null);
        if (token == null) return null;
        String body = get("/api/car/trip", token);
        if (body == null) return null;
        JSONObject root = new JSONObject(body);
        if (root.isNull("trip")) return null;
        JSONObject t = root.getJSONObject("trip");
        Trip trip = new Trip(t.getString("name"));
        JSONArray stops = t.getJSONArray("stops");
        for (int i = 0; i < stops.length(); i++) {
            JSONObject s = stops.getJSONObject(i);
            trip.stops.add(new Place(s.getString("title"), s.getString("name"), s.getDouble("lat"), s.getDouble("lng")));
        }
        JSONObject d = t.getJSONObject("dest");
        trip.dest = new Place("Destino", d.getString("name"), d.getDouble("lat"), d.getDouble("lng"));
        return trip;
    }
}
