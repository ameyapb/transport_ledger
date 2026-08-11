"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfigListEditor } from "./config-list-editor";
import type { ConfigListRow } from "@/lib/supabase/queries/config-lists";
import {
  LOADING_PARTY_NAMES_TABLE,
  PRODUCTS_TABLE,
  TOLL_ELIGIBLE_LOCATIONS_TABLE,
  TOLL_ELIGIBLE_TENDERS_TABLE,
} from "@/lib/constants/shipment";

type SettingsPageClientProps = {
  tollEligibleLocations: ConfigListRow[];
  tollEligibleTenders: ConfigListRow[];
  products: ConfigListRow[];
  loadingPartyNames: ConfigListRow[];
};

const SETTINGS_TABS = {
  TOLL_LOCATIONS: "toll-locations",
  TOLL_TENDERS: "toll-tenders",
  PRODUCTS: "products",
  LOADING_PARTIES: "loading-parties",
} as const;

export function SettingsPageClient({
  tollEligibleLocations,
  tollEligibleTenders,
  products,
  loadingPartyNames,
}: SettingsPageClientProps) {
  return (
    <Tabs defaultValue={SETTINGS_TABS.TOLL_LOCATIONS}>
      <TabsList>
        <TabsTrigger value={SETTINGS_TABS.TOLL_LOCATIONS}>Toll-Eligible Locations</TabsTrigger>
        <TabsTrigger value={SETTINGS_TABS.TOLL_TENDERS}>Toll-Eligible Tenders</TabsTrigger>
        <TabsTrigger value={SETTINGS_TABS.PRODUCTS}>Products</TabsTrigger>
        <TabsTrigger value={SETTINGS_TABS.LOADING_PARTIES}>Loading Party Names</TabsTrigger>
      </TabsList>

      <TabsContent value={SETTINGS_TABS.TOLL_LOCATIONS}>
        <ConfigListEditor
          label="Toll-Eligible Location"
          table={TOLL_ELIGIBLE_LOCATIONS_TABLE}
          initialValues={tollEligibleLocations}
        />
      </TabsContent>

      <TabsContent value={SETTINGS_TABS.TOLL_TENDERS}>
        <ConfigListEditor
          label="Toll-Eligible Tender"
          table={TOLL_ELIGIBLE_TENDERS_TABLE}
          initialValues={tollEligibleTenders}
        />
      </TabsContent>

      <TabsContent value={SETTINGS_TABS.PRODUCTS}>
        <ConfigListEditor label="Product" table={PRODUCTS_TABLE} initialValues={products} />
      </TabsContent>

      <TabsContent value={SETTINGS_TABS.LOADING_PARTIES}>
        <ConfigListEditor
          label="Loading Party Name"
          table={LOADING_PARTY_NAMES_TABLE}
          initialValues={loadingPartyNames}
        />
      </TabsContent>
    </Tabs>
  );
}
