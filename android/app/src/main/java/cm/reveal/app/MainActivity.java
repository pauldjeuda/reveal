package cm.reveal.app;

import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ReglagesSystemePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Pas de capture d'écran, et aperçu masqué dans les applications récentes (en plus du plugin PrivacyScreen).
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
    }
}
