package expo.modules.directsms

import android.Manifest
import android.content.pm.PackageManager
import android.telephony.SmsManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DirectSmsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DirectSms")

    AsyncFunction("send") { phoneNumber: String, message: String ->
      val context = appContext.reactContext ?: throw IllegalStateException("Android context is unavailable.")
      if (context.checkSelfPermission(Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
        throw SecurityException("Allow SMS permission before sending a bill.")
      }
      if (phoneNumber.isBlank() || message.isBlank()) throw IllegalArgumentException("A recipient and bill message are required.")
      val manager = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S) {
        context.getSystemService(SmsManager::class.java)
      } else {
        SmsManager.getDefault()
      }
      val parts = manager.divideMessage(message)
      if (parts.size > 1) manager.sendMultipartTextMessage(phoneNumber, null, parts, null, null)
      else manager.sendTextMessage(phoneNumber, null, message, null, null)
    }
  }
}
