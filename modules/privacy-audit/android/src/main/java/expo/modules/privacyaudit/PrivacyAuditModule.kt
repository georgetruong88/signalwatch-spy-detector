package expo.modules.privacyaudit

import android.app.admin.DevicePolicyManager
import android.content.Context
import android.content.pm.ApplicationInfo
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.provider.Settings

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private val SENSITIVE_PERMISSIONS = linkedMapOf(
  "android.permission.CAMERA" to "Camera",
  "android.permission.RECORD_AUDIO" to "Microphone",
  "android.permission.ACCESS_FINE_LOCATION" to "Precise location",
  "android.permission.ACCESS_COARSE_LOCATION" to "Approximate location",
  "android.permission.ACCESS_BACKGROUND_LOCATION" to "Background location",
  "android.permission.READ_CONTACTS" to "Contacts",
  "android.permission.READ_CALL_LOG" to "Call log",
  "android.permission.READ_SMS" to "SMS messages",
  "android.permission.READ_PHONE_STATE" to "Phone state",
  "android.permission.SYSTEM_ALERT_WINDOW" to "Display over other apps",
  "android.permission.BIND_ACCESSIBILITY_SERVICE" to "Accessibility service",
)

private val KNOWN_STORE_INSTALLERS = setOf(
  "com.android.vending",
  "com.google.android.packageinstaller",
  "com.android.packageinstaller",
  "com.amazon.venezia",
  "com.sec.android.app.samsungapps",
)

class PrivacyAuditModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PrivacyAudit")

    AsyncFunction("getAudit") {
      val context = appContext.reactContext
        ?: throw IllegalStateException("No Android context available")
      collectAudit(context)
    }
  }

  private fun collectAudit(context: Context): Map<String, Any> {
    val pm = context.packageManager

    val packages: List<PackageInfo> = try {
      pm.getInstalledPackages(PackageManager.GET_PERMISSIONS)
    } catch (e: Exception) {
      emptyList()
    }

    val sensitiveApps = mutableListOf<Map<String, Any>>()
    var scannedAppCount = 0
    var unknownSourceCount = 0

    for (pkg in packages) {
      val appInfo = pkg.applicationInfo ?: continue
      val isSystemApp = (appInfo.flags and ApplicationInfo.FLAG_SYSTEM) != 0
      if (isSystemApp) continue
      scannedAppCount++

      val sideloaded = isSideloaded(pm, pkg.packageName)
      if (sideloaded) unknownSourceCount++

      val grantedSensitive = grantedSensitivePermissions(pkg)
      if (grantedSensitive.isNotEmpty()) {
        sensitiveApps.add(
          mapOf(
            "packageName" to pkg.packageName,
            "label" to appLabel(pm, appInfo),
            "permissions" to grantedSensitive,
            "sideloaded" to sideloaded,
          )
        )
      }
    }
    sensitiveApps.sortByDescending { (it["permissions"] as List<*>).size }

    val accessibilityServices = enabledAccessibilityServices(context, pm)
    val deviceAdmins = activeDeviceAdmins(context, pm)

    val resolver = context.contentResolver
    val adbEnabled = Settings.Global.getInt(resolver, Settings.Global.ADB_ENABLED, 0) == 1
    val developerOptionsEnabled =
      Settings.Global.getInt(resolver, Settings.Global.DEVELOPMENT_SETTINGS_ENABLED, 0) == 1
    val vpnActive = isVpnActive(context)

    return mapOf(
      "sensitiveApps" to sensitiveApps,
      "accessibilityServices" to accessibilityServices,
      "deviceAdmins" to deviceAdmins,
      "adbEnabled" to adbEnabled,
      "developerOptionsEnabled" to developerOptionsEnabled,
      "vpnActive" to vpnActive,
      "unknownSourceAppCount" to unknownSourceCount,
      "scannedAppCount" to scannedAppCount,
    )
  }

  private fun grantedSensitivePermissions(pkg: PackageInfo): List<String> {
    val requested = pkg.requestedPermissions ?: return emptyList()
    val flags = pkg.requestedPermissionsFlags ?: return emptyList()
    val result = mutableListOf<String>()
    for (i in requested.indices) {
      val label = SENSITIVE_PERMISSIONS[requested[i]] ?: continue
      val granted = (flags.getOrNull(i) ?: 0) and PackageInfo.REQUESTED_PERMISSION_GRANTED
      if (granted != 0 && !result.contains(label)) {
        result.add(label)
      }
    }
    return result
  }

  private fun isSideloaded(pm: PackageManager, packageName: String): Boolean {
    return try {
      @Suppress("DEPRECATION")
      val installer = pm.getInstallerPackageName(packageName)
      installer == null || installer !in KNOWN_STORE_INSTALLERS
    } catch (e: Exception) {
      false
    }
  }

  private fun appLabel(pm: PackageManager, appInfo: ApplicationInfo): String {
    return try {
      pm.getApplicationLabel(appInfo).toString()
    } catch (e: Exception) {
      appInfo.packageName
    }
  }

  private fun enabledAccessibilityServices(context: Context, pm: PackageManager): List<Map<String, Any>> {
    val raw = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
      ?: return emptyList()
    return raw.split(':')
      .filter { it.isNotBlank() }
      .mapNotNull { component ->
        val packageName = component.substringBefore('/')
        if (packageName.isBlank()) return@mapNotNull null
        val label = try {
          val appInfo = pm.getApplicationInfo(packageName, 0)
          appLabel(pm, appInfo)
        } catch (e: Exception) {
          packageName
        }
        mapOf("packageName" to packageName, "label" to label)
      }
      .distinctBy { it["packageName"] }
  }

  private fun activeDeviceAdmins(context: Context, pm: PackageManager): List<Map<String, Any>> {
    val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as? DevicePolicyManager
      ?: return emptyList()
    val admins = try {
      dpm.activeAdmins
    } catch (e: Exception) {
      null
    } ?: return emptyList()

    return admins.map { component ->
      val packageName = component.packageName
      val label = try {
        appLabel(pm, pm.getApplicationInfo(packageName, 0))
      } catch (e: Exception) {
        packageName
      }
      mapOf("packageName" to packageName, "label" to label)
    }
  }

  private fun isVpnActive(context: Context): Boolean {
    return try {
      val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return false
      val network = cm.activeNetwork ?: return false
      val capabilities = cm.getNetworkCapabilities(network) ?: return false
      capabilities.hasTransport(NetworkCapabilities.TRANSPORT_VPN)
    } catch (e: Exception) {
      false
    }
  }
}
