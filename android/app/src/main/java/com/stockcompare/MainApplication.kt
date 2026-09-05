package com.stockcompare

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    val fontManager = com.facebook.react.common.assets.ReactFontManager.getInstance()
    fontManager.addCustomFont(this, "Poppins", R.font.poppins)
    fontManager.addCustomFont(this, "Poppins-Regular", R.font.poppins_regular)
    fontManager.addCustomFont(this, "Poppins-Medium", R.font.poppins_medium)
    fontManager.addCustomFont(this, "Poppins-SemiBold", R.font.poppins_semibold)
    fontManager.addCustomFont(this, "Poppins-Bold", R.font.poppins_bold)
    fontManager.addCustomFont(this, "Poppins-ExtraBold", R.font.poppins_extrabold)
    fontManager.addCustomFont(this, "Poppins-Light", R.font.poppins_light)
    loadReactNative(this)
  }
}
