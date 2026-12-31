module.exports = {
  name: "EthiYo",
  slug: "ethiyo",
  version: "0.1.0",
  platforms: ["android", "ios"],
  orientation: "portrait",
  userInterfaceStyle: "light",
  icon: "./assets/icon.png",
  backgroundColor: "#f5f7f2",
  ios: {
    bundleIdentifier: "app.ethiyo.rides",
    infoPlist: {
      NSLocalNetworkUsageDescription: "Connect to the ride server on your local network.",
    },
  },
  android: {
    package: "app.ethiyo.rides",
    blockedPermissions: [
      "android.permission.ACCESS_BACKGROUND_LOCATION",
      "android.permission.RECORD_AUDIO",
      "android.permission.READ_MEDIA_IMAGES",
      "android.permission.READ_MEDIA_VIDEO",
    ],
  },
  plugins: [
    ["expo-location", {
      locationWhenInUsePermission: "Place a checkpoint or share your location with this ride while the app is open.",
      locationAlwaysPermission: false,
      locationAlwaysAndWhenInUsePermission: false,
    }],
    ["expo-image-picker", {
      cameraPermission: "Take a photo to check in at the ride checkpoint.",
      photosPermission: false,
      microphonePermission: false,
    }],
    ["react-native-maps", { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_KEY }],
    "expo-secure-store",
  ],
};
