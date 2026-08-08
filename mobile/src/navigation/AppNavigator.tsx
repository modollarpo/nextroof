import React from 'react';
import {
  HomeScreen, LoginScreen, OnboardingScreen, MFAScreen,
  PropertiesScreen, PropertyDetailScreen, SearchScreen, MapSearchScreen,
  SavedPropertiesScreen, MaintenanceScreen, MessagingScreen,
  NotificationsScreen, WalletScreen, TenancyScreen, ContractsScreen,
  ContractorsScreen, ProfileScreen, KikiScreen, ComplianceScreen,
  CRMScreen, DeveloperScreen, InvestorScreen, BuyerScreen,
  ViewingsScreen, ReportsScreen, DocumentsScreen, SettingsScreen,
  InspectionsScreen, LandlordScreen,
} from '../screens';

const Stack = createNativeStackNavigator();
const Tab   = createBottomTabNavigator();

const NAVY = '#0F2942';
const TEAL = '#0E7490';

function AgentTabs() {
  return (
    <Tab.Navigator screenOptions={{
      tabBarActiveTintColor: TEAL, tabBarInactiveTintColor: '#94a3b8',
      tabBarStyle: { borderTopColor: '#e2e8f0', backgroundColor: '#fff', height: 60, paddingBottom: 8 },
      headerShown: false,
    }}>
      <Tab.Screen name="Home"        component={HomeScreen}       options={{ title: 'Home' }} />
      <Tab.Screen name="Properties"  component={PropertiesScreen} options={{ title: 'Properties' }} />
      <Tab.Screen name="CRM"         component={CRMScreen}        options={{ title: 'CRM' }} />
      <Tab.Screen name="Wallet"      component={WalletScreen}     options={{ title: 'Wallet' }} />
      <Tab.Screen name="Profile"     component={ProfileScreen}    options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

function TenantTabs() {
  return (
    <Tab.Navigator screenOptions={{
      tabBarActiveTintColor: TEAL, tabBarInactiveTintColor: '#94a3b8',
      tabBarStyle: { borderTopColor: '#e2e8f0', backgroundColor: '#fff', height: 60, paddingBottom: 8 },
      headerShown: false,
    }}>
      <Tab.Screen name="Home"        component={HomeScreen}        options={{ title: 'Home' }} />
      <Tab.Screen name="Tenancy"     component={TenancyScreen}     options={{ title: 'Tenancy' }} />
      <Tab.Screen name="Wallet"      component={WalletScreen}      options={{ title: 'Pay' }} />
      <Tab.Screen name="Maintenance" component={MaintenanceScreen} options={{ title: 'Fix' }} />
      <Tab.Screen name="Profile"     component={ProfileScreen}     options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  const user = useAuthStore(s => s.user);
  const isTenant = user?.role === 'tenant';

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{
        headerStyle: { backgroundColor: NAVY },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
      }}>
        {!user ? (
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
        ) : (
          <>
            <Stack.Screen name="Main" options={{ headerShown: false }}
              component={isTenant ? TenantTabs : AgentTabs} />
            <Stack.Screen name="Search"        component={SearchScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="Contracts"     component={ContractsScreen} />
            <Stack.Screen name="Compliance"    component={ComplianceScreen} />
            <Stack.Screen name="Kiki"          component={KikiScreen} options={{ title: 'Kiki AI' }} />
            <Stack.Screen name="Contractors"   component={ContractorsScreen} />
          </>
        )}
        <Stack.Screen name="Viewings" component={ViewingsScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Reports" component={ReportsScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Documents" component={DocumentsScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Settings" component={SettingsScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Inspections" component={InspectionsScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Landlord" component={LandlordScreen} options={{ headerShown: false }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
