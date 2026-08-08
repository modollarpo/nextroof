# NextRoof Mobile — React Native App

Enterprise-grade property management app for iOS and Android.

## Setup

```bash
cd mobile
npm install
cd ios && pod install && cd ..
```

## Run

```bash
npm run android   # Android emulator / device
npm run ios       # iOS simulator / device (macOS only)
```

## Build

```bash
npm run build:android   # Release APK/AAB
npm run build:ios       # Release IPA (requires Xcode + signing)
```

## Architecture

- **React Native 0.73** + TypeScript
- **React Navigation v6** — stack + bottom tabs (role-based)
- **TanStack Query v5** — data fetching with offline-first config
- **Zustand** — auth store + offline queue store
- **Socket.IO client** — real-time messaging
- **Firebase Messaging** — push notifications (FCM)
- **react-native-maps** — map property search
- **AsyncStorage** — token storage + offline queue persistence

## Screens (20 total)

| Screen | Roles |
|--------|-------|
| OnboardingScreen | All (first launch) |
| LoginScreen | All |
| MFAScreen | All (MFA-enabled users) |
| HomeScreen | All — role-adaptive dashboard |
| SearchScreen | All |
| MapSearchScreen | All |
| PropertyDetailScreen | All |
| SavedPropertiesScreen | Tenants, Buyers |
| TenancyScreen | Tenants |
| WalletScreen | All |
| MaintenanceScreen | Tenants, Landlords |
| CRMScreen | Agents, Admins |
| PropertiesScreen | Agents, Landlords |
| ContractorsScreen | Contractors, Agents |
| ComplianceScreen | Agents, Admins |
| ContractsScreen | All |
| KikiScreen | Agents, Landlords |
| MessagingScreen | All |
| NotificationsScreen | All |
| ProfileScreen | All |

## Role-based Tab Navigators

- **Agent/Admin/Developer/Buyer/Investor**: Home → Properties → Pipeline (CRM) → Wallet → Profile
- **Tenant**: Home → Tenancy → Wallet → Maintenance → Profile
- **Contractor**: Home → Jobs → Wallet → Profile
- **Landlord**: Home → Properties → Maintenance → Wallet → Profile
