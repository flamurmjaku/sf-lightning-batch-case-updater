# Salesforce Lightning – Batch Case Updater

A lightweight browser console script to bulk-update or mass-close selected Salesforce Cases (e.g., closing as **Spam**, **Duplicate**, or updating any custom/standard fields) directly from a Salesforce Lightning list view using the internal Aura batch API.

## How It Works
1. Traverses the Shadow DOM of the active Lightning list view to detect checked row checkboxes.
2. Extracts the corresponding Case IDs (`data-row-key-value`) and dynamically retrieves the active Aura session token.
3. Sends a single `executeBatchRecordOperations` request to update all selected Cases with your configured field values at once.

---

## Setup & Configuration

Because Salesforce validates internal session and app contexts, you need to extract four org-specific values once and define the fields you want to update in the `CONFIG` object at the top of `batch-update-cases.js`:

### Step 1: Extract Org Context Values
1. Open Salesforce in your Case list view and open Browser DevTools (`F12`) -> **Network** tab.
2. Manually update or close a single test Case (e.g., set `Status` to `Closed` and `Reason` to `Spam`).
3. Filter the Network tab for `aura?r=...&aura.RecordUi.executeBatchRecordOperations=1`.
4. Inspect the **Payload** tab under `aura.context` (or export a `.har` file) and copy the following values into `CONFIG`:

| Placeholder | Description | Example |
| :--- | :--- | :--- |
| `<YOUR_ORG_DOMAIN>` | Your Salesforce My Domain | `my-company` or `my-company--dev.sandbox` |
| `<YOUR_FWUID>` | Value from `fwuid` | `ZkJhOVpLN...` |
| `<YOUR_LOADED_APP_HASH>` | Value under `loaded["APPLICATION@markup://one:one"]` | `3911_Z1u-udZx...` |
| `<YOUR_APP_CONTEXT_ID>` | 18-character App ID under `globals.appContextId` | `06m...` |

### Step 2: Configure Target Fields (`fieldsToUpdate`)
Define the Salesforce **Field API Names** and target values you want to apply to all selected Cases:

```javascript
fieldsToUpdate: {
    Status: "Closed",
    Reason: "Spam"
    // Add any standard or custom Case fields (API names):
    // Priority: "Low",
    // Close_Reason__c: "Duplicate"
}
```

> **Note:** After major Salesforce seasonal releases, `fwuid` and `loadedAppHash` usually rotate and will need to be updated from the Network tab again.

---

## Usage
1. Navigate to a Case list view (`/lightning/o/Case/list`) in Salesforce Lightning.
2. Select the checkboxes next to all Cases you want to update.
3. Open the Browser Console (`F12` -> **Console**), paste the configured script, and press `Enter` (or save it as a Chrome/Edge DevTools Snippet for one-click reuse).
4. Review the confirmation dialog showing the exact field changes—once confirmed, all selected Cases are updated in the background and the page reloads automatically.
## Disclaimer
This script uses Salesforce's internal Aura endpoints and is intended for administrative productivity. Always test your field mappings in a Sandbox environment first.
