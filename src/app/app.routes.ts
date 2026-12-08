import { Routes } from '@angular/router';
import { HomeComponent } from './home/home.component';
import { TravelComponent } from './travel/travel.component';
import { ShopComponent } from './shop/shop.component';
import { AboutComponent } from './about/about.component';
import { FaqComponent } from './faq/faq.component';
import { LoginComponent } from './auth/login/login.component';
import { SignupComponent } from './auth/signup/signup.component';
import { ForgotPasswordComponent } from './auth/forgot-password/forgot-password.component';
import { ResetPasswordComponent } from './auth/reset-password/reset-password.component';
import { ProductDetailComponent } from './product/product-detail.component';
import { MyKitComponent } from './my-kit/my-kit.component';
import { MyCollectionComponent } from './my-collection/my-collection.component';
import { SavedKitDetailComponent } from './my-collection/saved-kit-detail/saved-kit-detail.component';
import { CartComponent } from './cart/cart.component';
import { CheckoutComponent } from './checkout/checkout.component';
import { AdminShellComponent } from './admin/admin-shell/admin-shell.component';
import { AdminProductListComponent } from './admin/product-list/admin-product-list.component';
import { AdminProductFormComponent } from './admin/product-form/admin-product-form.component';
import { AdminProductItemFormComponent } from './admin/product-item-form/admin-product-item-form.component';
import { AdminPopularKitsComponent } from './admin/popular-kits/admin-popular-kits.component';
import { AdminPopularKitFormComponent } from './admin/popular-kits/admin-popular-kit-form.component';
import { AdminInventoryComponent } from './admin/inventory/admin-inventory.component';
import { AdminPaymentsComponent } from './admin/payments/admin-payments.component';
import { AdminOrdersComponent } from './admin/orders/admin-orders.component';
import { AdminOrderDetailComponent } from './admin/orders/order-detail/admin-order-detail.component';
import { AdminStatisticsComponent } from './admin/statistics/admin-statistics.component';
import { AdminSettingsComponent } from './admin/settings/admin-settings.component';
import { AdminUserListComponent } from './admin/users/admin-user-list.component';
import { AdminUserFormComponent } from './admin/users/admin-user-form.component';
import { AdminTryTripComponent } from './admin/try-trip/admin-try-trip.component';
import { AdminKitSettingsComponent } from './admin/kit-settings/admin-kit-settings.component';
import { AdminMasterDataListComponent } from './admin/master-data/admin-master-data-list.component';
import { AdminMasterDataDetailComponent } from './admin/master-data/admin-master-data-detail.component';
import { AdminMasterDataFormComponent } from './admin/master-data/admin-master-data-form.component';
import { ProfileShellComponent } from './profile/profile-shell/profile-shell.component';
import { ProfileSettingsComponent } from './profile/settings/profile-settings.component';
import { TrackPackagesComponent } from './profile/track-packages/track-packages.component';
import { TrackPackageDetailComponent } from './profile/track-packages/order-detail/track-package-detail.component';
import { AddPaymentComponent } from './checkout/add-payment/add-payment.component';
import { requireLoginGuard } from './auth/require-login.guard';
import { KitEditorComponent } from './travel-planner/kit-editor/kit-editor.component';
import { PlannerHubComponent } from './travel-planner/planner-hub/planner-hub.component';
import { TravelPlannerDetailComponent } from './travel-planner/travel-planner-detail.component';
import { TravelPlannerListComponent } from './travel-planner/travel-planner-list.component';
import { requireAdminGuard } from './auth/require-admin.guard';
import { confirmLeaveMyKitGuard } from './my-kit/confirm-leave.guard';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'travel', component: TravelComponent },
  { path: 'shop', component: ShopComponent },
  { path: 'product/:id', component: ProductDetailComponent },
  { path: 'product/:id/items/:itemId', component: ProductDetailComponent },
  { path: 'my-kit', component: MyKitComponent, canDeactivate: [confirmLeaveMyKitGuard] },
  { path: 'my-kit/:savedId', component: MyKitComponent },
  { path: 'popular/:id', component: MyKitComponent },
  // The planner is its own section, not a panel inside the profile dashboard: planning a trip is a
  // focused task, and the sidebar competes with a form that already nests activities inside
  // destinations. Both routes are login-only — a plan belongs to an account.
  { path: 'planner', component: PlannerHubComponent, canActivate: [requireLoginGuard], pathMatch: 'full' },
  // Kits reuse the saved-kits page rather than a second implementation of the same list.
  { path: 'planner/kits', component: MyCollectionComponent, canActivate: [requireLoginGuard] },
  { path: 'planner/kits/:id', component: KitEditorComponent, canActivate: [requireLoginGuard] },
  { path: 'planner/itinerary', component: TravelPlannerListComponent, canActivate: [requireLoginGuard] },
  { path: 'planner/itinerary/:id', component: TravelPlannerDetailComponent, canActivate: [requireLoginGuard] },
  // Earlier links (and anything already bookmarked) still resolve.
  { path: 'profile/travel-planner', redirectTo: 'planner/itinerary', pathMatch: 'full' },
  { path: 'profile/travel-planner/:id', redirectTo: 'planner/itinerary/:id' },
  {
    path: 'profile',
    component: ProfileShellComponent,
    canActivate: [requireLoginGuard],
    children: [
      { path: '', redirectTo: 'collection', pathMatch: 'full' },
      { path: 'collection', component: MyCollectionComponent },
      { path: 'collection/:id', component: SavedKitDetailComponent },
      { path: 'orders', component: TrackPackagesComponent },
      { path: 'orders/:id', component: TrackPackageDetailComponent },
      { path: 'settings', component: ProfileSettingsComponent },
    ],
  },
  { path: 'cart', component: CartComponent },
  { path: 'checkout', component: CheckoutComponent, canActivate: [requireLoginGuard] },
  { path: 'checkout/pay/:orderId', component: AddPaymentComponent, canActivate: [requireLoginGuard] },
  { path: 'about', component: AboutComponent },
  { path: 'faq', component: FaqComponent },
  { path: 'login', component: LoginComponent },
  { path: 'signup', component: SignupComponent },
  { path: 'forgot-password', component: ForgotPasswordComponent },
  { path: 'reset-password', component: ResetPasswordComponent },
  {
    path: 'admin',
    component: AdminShellComponent,
    // Admin only: the backends already refuse non-admins (403), this keeps them from landing on
    // pages that would just look empty or broken.
    canActivate: [requireLoginGuard, requireAdminGuard],
    children: [
      { path: '', redirectTo: 'products', pathMatch: 'full' },
      { path: 'products', component: AdminProductListComponent },
      { path: 'products/new', component: AdminProductFormComponent },
      { path: 'products/:id/edit', component: AdminProductFormComponent },
      { path: 'products/:productId/items/new', component: AdminProductItemFormComponent },
      { path: 'products/:productId/items/:itemId/edit', component: AdminProductItemFormComponent },
      { path: 'popular-kits', component: AdminPopularKitsComponent },
      { path: 'popular-kits/new', component: AdminPopularKitFormComponent },
      { path: 'popular-kits/:id/edit', component: AdminPopularKitFormComponent },
      { path: 'inventory', component: AdminInventoryComponent },
      { path: 'payments', component: AdminPaymentsComponent },
      { path: 'orders', component: AdminOrdersComponent },
      { path: 'orders/:id', component: AdminOrderDetailComponent },
      { path: 'statistics', component: AdminStatisticsComponent },
      // Backed by POST /admin/survey/explain, which needs the BASIC_READ permission; the backend enforces it.
      { path: 'try-a-trip', component: AdminTryTripComponent },
      { path: 'settings', component: AdminSettingsComponent },
      { path: 'users', component: AdminUserListComponent, canActivate: [requireAdminGuard] },
      { path: 'users/new', component: AdminUserFormComponent, canActivate: [requireAdminGuard] },
      { path: 'users/:username', component: AdminUserFormComponent, canActivate: [requireAdminGuard] },
      { path: 'kit-settings', component: AdminKitSettingsComponent, canActivate: [requireAdminGuard] },
      { path: 'master-data', component: AdminMasterDataListComponent, canActivate: [requireAdminGuard] },
      { path: 'master-data/:key', component: AdminMasterDataDetailComponent, canActivate: [requireAdminGuard] },
      // 'new' must stay ahead of ':id' — otherwise /master-data/destination/new resolves as an
      // edit of a value whose id is literally "new".
      { path: 'master-data/:key/new', component: AdminMasterDataFormComponent, canActivate: [requireAdminGuard] },
      { path: 'master-data/:key/:id', component: AdminMasterDataFormComponent, canActivate: [requireAdminGuard] },
    ],
  },

  /* WILDCARD (must be last!!! will redirect to homepage) */
  { path: '**', redirectTo: '' },
];
