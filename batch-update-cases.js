(async function() {
    // =========================================================================
    // KONFIGURATION – Bitte einmalig mit den eigenen Werten ausfüllen
    // =========================================================================
    const CONFIG = {
        orgDomain: "<YOUR_ORG_DOMAIN>",             // z.B. "meine-firma" oder "meine-firma--dev.sandbox"
        fwuid: "<YOUR_FWUID>",                      // aus aura.context -> fwuid
        loadedAppHash: "<YOUR_LOADED_APP_HASH>",    // aus aura.context -> loaded["APPLICATION@markup://one:one"]
        appContextId: "<YOUR_APP_CONTEXT_ID>",      // 18-stellige App-ID (06m...) aus aura.context -> globals.appContextId

        // Hier beliebige Salesforce Case-Felder (API-Namen) & Zielwerte definieren:
        fieldsToUpdate: {
            Status: "Closed",
            Reason: "Spam"
            // Weitere Beispiele:
            // Priority: "Low",
            // Sub_Reason__c: "Duplicate"
        }
    };
    // =========================================================================

    try {
        // 1. Aura Session-Token dynamisch auslesen (unabhängig vom aktuellen Variablennamen wie Ac/Cc)
        const cs = window.aura?.clientService || {};
        const token = cs.Ac || cs.Cc || Object.values(cs).find(
            val => typeof val === "string" && val.startsWith("eyJ") && val.length > 50
        );

        if (!token) {
            alert("Aura Session-Token konnte nicht ausgelesen werden. Bitte Seite neu laden.");
            return;
        }

        // 2. Native Hilfsfunktion für die Shadow-DOM-Suche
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

        // 3. IDs aus den ausgewählten Tabellenzeilen sammeln
        const selectedIds = querySelectorAllDeep('td input[type="checkbox"]')
            .filter(i => i.checked)
            .map(i => i.closest('tr')?.getAttribute('data-row-key-value'))
            .filter(Boolean);

        if (selectedIds.length === 0) {
            alert("Keine Zeilen ausgewählt oder keine Case-IDs gefunden.");
            return;
        }

        // Dynamische Zusammenfassung für die Sicherheitsabfrage erstellen
        const changesSummary = Object.entries(CONFIG.fieldsToUpdate)
            .map(([key, val]) => `${key}: "${val}"`)
            .join(", ");

        if (!confirm(`Möchten Sie wirklich ${selectedIds.length} Cases aktualisieren?\n\nNeue Werte: ${changesSummary}`)) {
            return;
        }

        console.log(`Starte Batch-Update (${changesSummary}) für ${selectedIds.length} Cases...`);

        // 4. Array für die "records" dynamisch aus CONFIG.fieldsToUpdate erstellen
        const recordsArray = selectedIds.map(caseId => ({
            fields: {
                Id: caseId,
                ...CONFIG.fieldsToUpdate
            }
        }));

        // 5. Message- und Kontext-Struktur zusammenbauen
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

        // 6. Absenden des Batch-Requests
        const response = await fetch(`https://${CONFIG.orgDomain}://`, {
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
            console.log("Server-Antwort:", result);
            console.log(`✅ Fertig! ${selectedIds.length} Cases wurden aktualisiert.`);
            window.location.reload();
        } else {
            console.error(`Fehler beim Aktualisieren der Cases: HTTP ${response.status}`);
        }

    } catch (e) {
        console.error("Allgemeiner Skriptfehler: " + e.message);
    }
})();
