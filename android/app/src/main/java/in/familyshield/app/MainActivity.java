package in.familyshield.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import in.familyshield.app.appsafety.AppSafetyPlugin;
import in.familyshield.app.appsafety.ShareReceiverPlugin;
import in.familyshield.app.callshield.CallShieldPlugin;
import in.familyshield.app.speech.SpeechPlugin;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(CallShieldPlugin.class);
        registerPlugin(AppSafetyPlugin.class);
        registerPlugin(ShareReceiverPlugin.class);
        registerPlugin(SpeechPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
