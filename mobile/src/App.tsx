import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar, Platform, View } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from './stores/auth.store';
import Svg, { Path, Rect, Defs, LinearGradient, Stop, Circle } from 'react-native-svg';

import { TabBar } from './components/TabBar';
import {
  HomeScreen, LoginScreen, MFAScreen, OnboardingScreen, ProfileScreen,
  SearchScreen, PropertyDetailScreen, SavedPropertiesScreen,
  TenancyScreen, WalletScreen, PropertiesScreen, CRMScreen,
  MaintenanceScreen, NotificationsScreen, ContractsScreen,
  ComplianceScreen, KikiScreen, ContractorsScreen, MessagingScreen,
  MapSearchScreen, DeveloperScreen, InvestorScreen, BuyerScreen,
  ViewingsScreen, ReportsScreen, DocumentsScreen, SettingsScreen, AdminScreen,
  InspectionsScreen, LandlordScreen, RegisterScreen, AddPropertyScreen,
} from './screens';

const Tab   = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
const NAVY  = '#0F2942';
const TEAL  = '#0E7490';

// ── SVG tab icons (zero emoji dependency) ────────────────────
const TabIcons: Record<string, (props: {color:string;size:number}) => JSX.Element> = {
  Home: ({color,size}) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><Path d="M9 22V12h6v10"/>
    </Svg>
  ),
  Properties: ({color,size}) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 2h16a2 2 0 0 1 2 2v18H2V4a2 2 0 0 1 2-2zM9 22V12h6v10M9 7h1M14 7h1M9 12h1M14 12h1"/>
    </Svg>
  ),
  Pipeline: ({color,size}) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>
    </Svg>
  ),
  Wallet: ({color,size}) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M21 12V7H5a2 2 0 0 1 0-4h14v4M3 5v14a2 2 0 0 0 2 2h16v-5M18 12a2 2 0 0 0 0 4h4v-4z"/>
    </Svg>
  ),
  Profile: ({color,size}) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8"/>
    </Svg>
  ),
  Tenancy: ({color,size}) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.78 7.78 5.5 5.5 0 0 1 7.77-7.77zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>
    </Svg>
  ),
  Maintenance: ({color,size}) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
    </Svg>
  ),
  Docs: ({color,size}) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6"/>
    </Svg>
  ),
  Messages: ({color,size}) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    </Svg>
  ),
  Jobs: ({color,size}) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
    </Svg>
  ),
  Pay: ({color,size}) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
    </Svg>
  ),
  Search: ({color,size}) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z"/>
    </Svg>
  ),
  Portfolio: ({color,size}) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M18 20V10M12 20V4M6 20v-6"/>
    </Svg>
  ),
  Settings: ({color,size}) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </Svg>
  ),
};

const ico = (name: string) => ({ tabBarIcon: ({ color, size }: { color:string; size:number }) => {
  const Icon = TabIcons[name];
  return Icon ? <Icon color={color} size={size} /> : null;
}});

const tabOpts = { tabBar: (props: any) => <TabBar {...props} />, headerShown: false };

// ── Role-based tab navigators ────────────────────────────────
function AgentTabs() {
  return (
    <Tab.Navigator screenOptions={tabOpts}>
      <Tab.Screen name="Home"       component={HomeScreen}       options={{ ...ico('Home') }}       />
      <Tab.Screen name="Properties" component={PropertiesScreen} options={{ ...ico('Properties') }} />
      <Tab.Screen name="Pipeline"   component={CRMScreen}        options={{ ...ico('Pipeline') }}   />
      <Tab.Screen name="Messages"   component={MessagingScreen}  options={{ ...ico('Messages') }}   />
      <Tab.Screen name="Profile"    component={ProfileScreen}    options={{ ...ico('Profile') }}    />
    </Tab.Navigator>
  );
}

function TenantTabs() {
  return (
    <Tab.Navigator screenOptions={tabOpts}>
      <Tab.Screen name="Dashboard" component={HomeScreen}    options={{ ...ico('Home') }}        />
      <Tab.Screen name="Home"      component={HomeScreen}    options={{ ...ico('Home') }}        />
      <Tab.Screen name="Tenancy"   component={TenancyScreen} options={{ ...ico('Tenancy') }}     />
      <Tab.Screen name="Pay"       component={WalletScreen}  options={{ ...ico('Pay') }}         />
      <Tab.Screen name="Fix"       component={MaintenanceScreen} options={{ ...ico('Maintenance') }} />
      <Tab.Screen name="Docs"      component={DocumentsScreen} options={{ ...ico('Docs') }}        />
    </Tab.Navigator>
  );
}

function LandlordTabs() {
  return (
    <Tab.Navigator screenOptions={tabOpts}>
      <Tab.Screen name="Portfolio"   component={LandlordScreen}    options={{ ...ico('Portfolio') }}    />
      <Tab.Screen name="Properties"  component={PropertiesScreen}  options={{ ...ico('Properties') }}   />
      <Tab.Screen name="Maintenance" component={MaintenanceScreen} options={{ ...ico('Maintenance') }}  />
      <Tab.Screen name="Wallet"      component={WalletScreen}      options={{ ...ico('Wallet') }}       />
      <Tab.Screen name="Profile"     component={ProfileScreen}     options={{ ...ico('Profile') }}      />
    </Tab.Navigator>
  );
}

function ContractorTabs() {
  return (
    <Tab.Navigator screenOptions={tabOpts}>
      <Tab.Screen name="Jobs"     component={ContractorsScreen} options={{ ...ico('Jobs') }}    />
      <Tab.Screen name="Wallet"   component={WalletScreen}      options={{ ...ico('Wallet') }}  />
      <Tab.Screen name="Settings" component={SettingsScreen}    options={{ ...ico('Settings') }} />
    </Tab.Navigator>
  );
}

function DeveloperTabs() {
  return (
    <Tab.Navigator screenOptions={tabOpts}>
      <Tab.Screen name="Projects" component={DeveloperScreen}  options={{ ...ico('Properties') }} />
      <Tab.Screen name="Pipeline" component={CRMScreen}        options={{ ...ico('Pipeline') }}   />
      <Tab.Screen name="Reports"  component={ReportsScreen}    options={{ ...ico('Portfolio') }}  />
      <Tab.Screen name="Wallet"   component={WalletScreen}     options={{ ...ico('Wallet') }}     />
      <Tab.Screen name="Profile"  component={ProfileScreen}    options={{ ...ico('Profile') }}    />
    </Tab.Navigator>
  );
}

function InvestorTabs() {
  return (
    <Tab.Navigator screenOptions={tabOpts}>
      <Tab.Screen name="Portfolio" component={InvestorScreen}  options={{ ...ico('Portfolio') }}  />
      <Tab.Screen name="Search"    component={SearchScreen}    options={{ ...ico('Search') }}     />
      <Tab.Screen name="Saved"     component={SavedPropertiesScreen} options={{ ...ico('Docs') }} />
      <Tab.Screen name="Profile"   component={ProfileScreen}   options={{ ...ico('Profile') }}    />
    </Tab.Navigator>
  );
}

function BuyerTabs() {
  return (
    <Tab.Navigator screenOptions={tabOpts}>
      <Tab.Screen name="Search"    component={SearchScreen}         options={{ ...ico('Search') }}     />
      <Tab.Screen name="Saved"     component={SavedPropertiesScreen} options={{ ...ico('Docs') }}      />
      <Tab.Screen name="Profile"   component={ProfileScreen}        options={{ ...ico('Profile') }}    />
    </Tab.Navigator>
  );
}

function AdminTabs() {
  return (
    <Tab.Navigator screenOptions={tabOpts}>
      <Tab.Screen name="Dashboard" component={AdminScreen}   options={{ ...ico('Dashboard') }} />
      <Tab.Screen name="Users"     component={AdminScreen}   options={{ ...ico('Users') }}     />
      <Tab.Screen name="Settings"  component={SettingsScreen} options={{ ...ico('Settings') }}  />
    </Tab.Navigator>
  );
}

// ── Role → Tab map ───────────────────────────────────────────
function RoleTabs({ role }: { role: string }) {
  switch (role) {
    case 'admin':
    case 'super_admin':        return <AdminTabs />;
    case 'tenant':             return <TenantTabs />;
    case 'landlord':
    case 'property_manager':   return <LandlordTabs />;
    case 'contractor':         return <ContractorTabs />;
    case 'developer':          return <DeveloperTabs />;
    case 'investor':           return <InvestorTabs />;
    case 'buyer':              return <BuyerTabs />;
    default:                   return <AgentTabs />;
  }
}

// ── Root stack: auth + main + modals ─────────────────────────
function RootStack() {
  const { user, isLoading, hydrate } = useAuthStore();

  useEffect(() => { hydrate(); }, []);

  if (isLoading) return null; // splash — handled by native splash screen

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!user ? (
        // Auth stack
        <>
          <Stack.Screen name="Onboarding"    component={OnboardingScreen} />
          <Stack.Screen name="Register"      component={RegisterScreen}   />
          <Stack.Screen name="Login"         component={LoginScreen}      />
          <Stack.Screen name="MFA"           component={MFAScreen}        />
        </>
      ) : (
        // Authenticated stack
        <>
          <Stack.Screen name="Main" children={() => <RoleTabs role={user.role ?? 'agent'} />} />
          {/* Push screens accessible from any role */}
          <Stack.Screen name="PropertyDetail"   component={PropertyDetailScreen}   options={{ presentation: 'card' }}       />
          <Stack.Screen name="Notifications"    component={NotificationsScreen}    options={{ presentation: 'modal' }}      />
          <Stack.Screen name="Search"           component={SearchScreen}           options={{ presentation: 'card' }}       />
          <Stack.Screen name="MapSearch"        component={MapSearchScreen}        options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="SavedProperties" component={SavedPropertiesScreen}  options={{ presentation: 'card' }}       />
          <Stack.Screen name="Viewings"         component={ViewingsScreen}         options={{ presentation: 'card' }}       />
          <Stack.Screen name="Reports"          component={ReportsScreen}          options={{ presentation: 'card' }}       />
          <Stack.Screen name="Documents"        component={DocumentsScreen}        options={{ presentation: 'card' }}       />
          <Stack.Screen name="Inspections"      component={InspectionsScreen}      options={{ presentation: 'card' }}       />
          <Stack.Screen name="Contracts"        component={ContractsScreen}        options={{ presentation: 'card' }}       />
          <Stack.Screen name="Compliance"       component={ComplianceScreen}       options={{ presentation: 'card' }}       />
          <Stack.Screen name="Kiki"             component={KikiScreen}             options={{ presentation: 'card' }}       />
          <Stack.Screen name="Settings"         component={SettingsScreen}         options={{ presentation: 'modal' }}      />
          <Stack.Screen name="Messaging"        component={MessagingScreen}        options={{ presentation: 'card' }}       />
          <Stack.Screen name="AddProperty"      component={AddPropertyScreen}      options={{ presentation: 'modal' }}      />
        </>
      )}
    </Stack.Navigator>
  );
}

// ── App root ─────────────────────────────────────────────────
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 30_000,
      gcTime: 10 * 60_000,
    },
  },
});

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <NavigationContainer>
          <StatusBar
            barStyle="light-content"
            backgroundColor={NAVY}
            translucent={Platform.OS === 'android'}
          />
          <RootStack />
        </NavigationContainer>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
