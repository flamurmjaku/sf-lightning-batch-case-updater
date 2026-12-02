(async function() {
    // =========================================================================
    // CONFIGURATION – Set these values for your Salesforce org.
    // =========================================================================
    const CONFIG = {
        orgDomain: "<YOUR_ORG_DOMAIN>",             // e.g. "my-company" or "my-company--dev.sandbox"
        fwuid: "<YOUR_FWUID>",                      // from aura.context -> fwuid
        loadedAppHash: "<YOUR_LOADED_APP_HASH>",    // from aura.context -> loaded["APPLICATION@markup://one:one"]
        appContextId: "<YOUR_APP_CONTEXT_ID>",      // 18-character app ID (06m...) from aura.context -> globals.appContextId

        // Set the Case fields to update by API name and specify their new values.
        fieldsToUpdate: {
            Status: "Closed",
            Reason: "Spam"
            // More examples:
            // Priority: "Low",
            // Sub_Reason__c: "Duplicate"
        }
    };
    // =========================================================================

    try {
        // 1. Read the current Aura session token, allowing for changes to its property name.
        const cs = window.aura?.clientService || {};
        const token = cs.Ac || cs.Cc || Object.values(cs).find(
            val => typeof val === "string" && val.startsWith("eyJ") && val.length > 50
        );

        if (!token) {
            alert("Could not read the Aura session token. Please reload the page.");
            return;
        }

        // 2. Search the document and its open shadow roots for matching elements.
        function querySelectorAllDeep(selector, root = document) {
            let elements = Array.from(root.querySelectorAll(selector));
            const shadowRoots = Array.from(root.querySelectorAll('*'))
                                     .map(el => el.shadowRoot)
                                     .filter(Boolean);
            
            for (const shadowRoot of shadowRoots) {
                elements = elements.concat(querySelectorAllDeep(selector, shadowRoot));
            }
            return elements;
        }

        // 3. Collect the Case IDs from the selected table rows.
        const selectedIds = querySelectorAllDeep('td input[type="checkbox"]')
            .filter(i => i.checked)
            .map(i => i.closest('tr')?.getAttribute('data-row-key-value'))
            .filter(Boolean);

        if (selectedIds.length === 0) {
            alert("No rows selected or no Case IDs found.");
            return;
        }

        // Show the configured field changes in the confirmation dialog.
        const changesSummary = Object.entries(CONFIG.fieldsToUpdate)
            .map(([key, val]) => `${key}: "${val}"`)
            .join(", ");

        if (!confirm(`Update ${selectedIds.length} selected Cases?\n\nNew field values: ${changesSummary}`)) {
            return;
        }

        console.log(`Starting batch update for ${selectedIds.length} Cases (${changesSummary})...`);

        // 4. Build one record per selected Case using CONFIG.fieldsToUpdate.
        const recordsArray = selectedIds.map(caseId => ({
            fields: {
                Id: caseId,
                ...CONFIG.fieldsToUpdate
            }
        }));

        // 5. Build the batch update message and its Lightning app context.
        const pageURI = "/lightning/o/Case/list";
        const referrer = window.location.href;

        const messageStructure = {
            actions: [
                {
                    id: "1319;a",
                    descriptor: "aura://RecordUiController/ACTION$executeBatchRecordOperations",
                    callingDescriptor: "UNKNOWN",
                    params: {
                        recordInput: {
                            allOrNone: false,
                            operations: [
                                {
                                    type: "UPDATE",
                                    records: recordsArray
                                }
                            ]
                        },
                        useDefaultRule: false
                    }
                }
            ]
        };

        const auraContext = {
            mode: "PROD",
            fwuid: CONFIG.fwuid,
            app: "one:one",
            loaded: {
                "APPLICATION@markup://one:one": CONFIG.loadedAppHash
            },
            dn: [],
            globals: {
                appContextId: CONFIG.appContextId
            },
            uad: true
        };

        const body = `message=${encodeURIComponent(JSON.stringify(messageStructure))}` +
                     `&aura.context=${encodeURIComponent(JSON.stringify(auraContext))}` +
                     `&aura.pageURI=${encodeURIComponent(pageURI)}` +
                     `&aura.token=${encodeURIComponent(token)}`;

        // 6. Send the batch request.
        const response = await fetch(`https://${CONFIG.orgDomain}.lightning.force.com/aura?r=46&aura.RecordUi.executeBatchRecordOperations=1`, {
            method: "POST",
            headers: {
                "content-type": "application/x-www-form-urlencoded; charset=UTF-8"
            },
            referrer: referrer,
            body: body,
            mode: "cors",
            credentials: "include"
        });

        if (response.ok) {
            const result = await response.json();
            console.log("Server response:", result);
            console.log(`Batch response received for ${selectedIds.length} selected Cases.`);
            window.location.reload();
        } else {
            console.error(`Failed to update Cases: HTTP ${response.status}`);
        }

    } catch (e) {
        console.error("Script error: " + e.message);
    }
})();
