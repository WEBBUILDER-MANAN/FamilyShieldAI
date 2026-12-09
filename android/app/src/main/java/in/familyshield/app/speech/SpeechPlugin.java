package in.familyshield.app.speech;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Reads safety alerts aloud with the phone's own text-to-speech engine (no network, no permission).
 * Whether a language can be spoken depends on the voices installed on the phone; JS checks with
 * isLanguageAvailable() first and shows a hint instead of reading in the wrong accent.
 */
@CapacitorPlugin(name = "Speech")
public class SpeechPlugin extends Plugin {
    private TextToSpeech tts;
    private boolean ready = false;
    private final List<Runnable> pending = new ArrayList<>();

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> {
            synchronized (pending) {
                ready = status == TextToSpeech.SUCCESS;
                for (Runnable r : pending) r.run();
                pending.clear();
            }
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) {}
            @Override public void onDone(String id) { notifyListeners("speechEnd", new JSObject()); }
            @Override public void onError(String id) { notifyListeners("speechEnd", new JSObject()); }
        });
    }

    private void whenReady(PluginCall call, Runnable r) {
        synchronized (pending) {
            if (tts == null) { call.reject("unavailable"); return; }
            if (ready) r.run(); else pending.add(r);
        }
    }

    private static Locale locale(String tag) {
        return Locale.forLanguageTag(tag == null || tag.isEmpty() ? "en-IN" : tag);
    }

    private boolean available(Locale l) {
        int r = tts.isLanguageAvailable(l);
        return r == TextToSpeech.LANG_AVAILABLE || r == TextToSpeech.LANG_COUNTRY_AVAILABLE || r == TextToSpeech.LANG_COUNTRY_VAR_AVAILABLE;
    }

    @PluginMethod
    public void isLanguageAvailable(PluginCall call) {
        whenReady(call, () -> {
            JSObject ret = new JSObject();
            ret.put("available", ready && available(locale(call.getString("lang"))));
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        whenReady(call, () -> {
            if (!ready) { call.reject("unavailable"); return; }
            Locale l = locale(call.getString("lang"));
            if (!available(l)) { call.reject("no_voice"); return; }
            tts.setLanguage(l);
            tts.setSpeechRate(call.getFloat("rate", 0.95f));
            // Engines cap one utterance (~4000 chars); alerts are far shorter, but trim defensively.
            String t = text.length() > 3900 ? text.substring(0, 3900) : text;
            tts.speak(t, TextToSpeech.QUEUE_FLUSH, new Bundle(), "fs-" + System.currentTimeMillis());
            call.resolve();
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (tts != null) tts.stop();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) { tts.stop(); tts.shutdown(); tts = null; }
    }
}
