sap.ui.define([
    "sap/m/MessageToast",
    "sap/ui/core/library",
    "sap/m/Token",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (MessageToast, coreLibrary, Token, Filter, FilterOperator) {
    "use strict";

    var ValueState = coreLibrary.ValueState;

    return {

        /* =========================
           CONTEXT CHANGE
        ========================== */
        onModelContextChange: function (oEvent) {
            var oMultiInput = oEvent.getSource();
            var oContext = oMultiInput.getBindingContext();

            if (!oContext) return;

            oMultiInput.unbindProperty("tooltip");

            oMultiInput.bindProperty("tooltip", {
                path: "multiInput",
                targetType: "any",
                formatter: function (sValue) {

                    var oData = oContext.getObject();
                    if (!oData) return "";

                    var bIsEditable = oData.IsActiveEntity === false;

                    var aTokens = oMultiInput.getTokens();
                    var sCurrent = aTokens.map(function (t) { return t.getKey(); }).join("|");

                    if (sValue === sCurrent && aTokens.length > 0) {
                        if (aTokens[0].getEditable() === bIsEditable) {
                            return sValue ? "Selected: " + sValue.split("|").join(", ") : "No selection";
                        }
                    }

                    oMultiInput.removeAllTokens();

                    if (sValue) {
                        // Deduplicate values from DB before rendering tokens
                        var aNames = sValue.split("|").filter(Boolean);
                        var aUniqueNames = aNames.filter(function (sName, iIndex, aSelf) {
                            return aSelf.indexOf(sName) === iIndex;
                        });

                        aUniqueNames.forEach(function (sName) {
                            oMultiInput.addToken(new Token({
                                key: sName,
                                text: sName,
                                editable: bIsEditable
                            }));
                        });

                        // If duplicates were found in DB, clean them up
                        if (aNames.length !== aUniqueNames.length) {
                            var oCtxBind = oMultiInput.getBindingContext();
                            if (oCtxBind) {
                                oCtxBind.setProperty("multiInput", aUniqueNames.join("|"));
                            }
                        }
                    }

                    return sValue ? "Selected: " + sValue.split("|").join(", ") : "No selection";
                }
            });
        },

        /* =========================
           VALUE HELP
        ========================== */
        onValueHelpRequest: function (oEvent) {
            var oMultiInput = oEvent.getSource();
            var oDialog = oMultiInput.getDependents()[0];

            if (!oDialog) {
                console.error("SelectDialog not found in dependents!");
                return;
            }

            // ✅ FIX 1: Ensure the OData model is explicitly set on the dialog
            var oModel = oMultiInput.getModel();
            if (oModel) {
                oDialog.setModel(oModel);
            }

            // Clear any previous error state
            oMultiInput.setValueState(ValueState.None);
            oMultiInput.setValueStateText("");

            // Clear previous selections
            oDialog.clearSelection();

            // Track newly selected keys within this dialog session
            var aSessionSelectedKeys = [];

            // Build the selection guard function
            var fnSelectionLimitGuard = function (oSelEvent) {
                var oItem = oSelEvent.getParameter("listItem");
                var bSelected = oSelEvent.getParameter("selected");

                var oObj = oItem.getBindingContext() && oItem.getBindingContext().getObject();
                var sName = oObj ? oObj.name : null;

                if (!bSelected) {
                    // Remove from session tracking when deselected
                    aSessionSelectedKeys = aSessionSelectedKeys.filter(function (k) { return k !== sName; });
                    oMultiInput.setValueState(ValueState.None);
                    oMultiInput.setValueStateText("");
                    return;
                }

                // Check duplicate against existing tokens
                var aExistingKeys = oMultiInput.getTokens().map(function (t) { return t.getKey(); });

                if (sName && aExistingKeys.includes(sName)) {
                    oItem.setSelected(false);
                    oMultiInput.setValueState(ValueState.Error);
                    oMultiInput.setValueStateText("'" + sName + "' is already selected.");
                    MessageToast.show("'" + sName + "' is already selected.");
                    return;
                }

                // Check duplicate within current dialog session
                if (sName && aSessionSelectedKeys.includes(sName)) {
                    oItem.setSelected(false);
                    oMultiInput.setValueState(ValueState.Error);
                    oMultiInput.setValueStateText("'" + sName + "' is already chosen in this selection.");
                    MessageToast.show("'" + sName + "' is already chosen in this selection.");
                    return;
                }

                // Clear error for valid selection
                oMultiInput.setValueState(ValueState.None);
                oMultiInput.setValueStateText("");

                // 30 item limit check
                var iTotalCount = aExistingKeys.length + aSessionSelectedKeys.length + 1;
                if (iTotalCount > 30) {
                    oItem.setSelected(false);
                    MessageToast.show("Maximum 30 values allowed.");
                    return;
                }

                // Track this selection in session
                aSessionSelectedKeys.push(sName);
            };

            // ✅ FIX 2: Open the dialog FIRST so the internal list (_oList) gets rendered
            oDialog.open();

            // ✅ FIX 3: Apply filter and attach list events AFTER the dialog has rendered
            oDialog.attachEventOnce("updateFinished", function () {

                // Apply mode filter based on radio button selection
                var oBinding = oDialog.getBinding("items");
                if (oBinding) {
                    var oRadio = sap.ui.core.Element.getElementById("sRadioButtonGroupId");
                    var iSelected = oRadio ? oRadio.getSelectedIndex() : 0;

                    var oModeFilter = iSelected === 0
                        ? new Filter("name", FilterOperator.NotStartsWith, "MV")
                        : new Filter("name", FilterOperator.StartsWith, "MV");

                    oBinding.filter([oModeFilter]);
                }

                // ✅ FIX 4: Attach selection guard to list only after it exists
                var oList = oDialog._oList;
                if (oList) {
                    // Detach any previously attached guard to avoid duplicate handlers
                    if (oDialog._fnSyncSelections) {
                        oList.detachUpdateFinished(oDialog._fnSyncSelections);
                        oDialog._fnSyncSelections = null;
                    }
                    if (oDialog._fnSelectionLimitGuard) {
                        oList.detachSelectionChange(oDialog._fnSelectionLimitGuard);
                    }

                    oDialog._fnSelectionLimitGuard = fnSelectionLimitGuard;
                    oList.attachSelectionChange(fnSelectionLimitGuard);
                }
            });
        },

        /* =========================
           SEARCH
        ========================== */
        onValueHelpSearch: function (oEvent) {
            var sValue = oEvent.getParameter("value");

            var oRadio = sap.ui.core.Element.getElementById("sRadioButtonGroupId");
            var iSelected = oRadio ? oRadio.getSelectedIndex() : 0;

            var oModeFilter = iSelected === 0
                ? new Filter("name", FilterOperator.NotStartsWith, "MV")
                : new Filter("name", FilterOperator.StartsWith, "MV");

            var oSearchFilter = new Filter("name", FilterOperator.Contains, sValue);

            var oCombined = new Filter({
                filters: [oModeFilter, oSearchFilter],
                and: true
            });

            oEvent.getSource().getBinding("items").filter([oCombined]);
        },

        /* =========================
           CONFIRM
        ========================== */
        onValueHelpConfirm: function (oEvent) {
            var aSelectedContexts = oEvent.getParameter("selectedContexts");
            var oMultiInput = oEvent.getSource().getParent();

            // Get existing token keys BEFORE clearing
            var aExistingKeys = oMultiInput.getTokens().map(function (t) { return t.getKey(); });

            // Get newly selected names — exclude duplicates already in tokens
            var aNewNames = aSelectedContexts
                .map(function (oCtx) { return oCtx.getObject().name; })
                .filter(function (sName) { return !aExistingKeys.includes(sName); });

            // Merge: previous + new — deduplicated
            var aMergedNames = aExistingKeys.concat(aNewNames).filter(function (sName, iIndex, aSelf) {
                return aSelf.indexOf(sName) === iIndex;
            });

            if (aMergedNames.length > 30) {
                oMultiInput.setValueState(ValueState.Error);
                oMultiInput.setValueStateText("Maximum 30 values allowed.");
                MessageToast.show("Maximum 30 values allowed.");
                return;
            }

            // Clear error state
            oMultiInput.setValueState(ValueState.None);
            oMultiInput.setValueStateText("");

            // Remove all and re-add merged tokens
            oMultiInput.removeAllTokens();

            aMergedNames.forEach(function (sName) {
                oMultiInput.addToken(new Token({
                    key: sName,
                    text: sName,
                    editable: true
                }));
            });

            // Save deduplicated merged value to backend
            var sConcatenated = aMergedNames.join("|");

            var oCtx = oMultiInput.getBindingContext();
            if (oCtx) {
                oCtx.setProperty("multiInput", sConcatenated);
            }
        },

        /* =========================
           TOKEN REMOVE
        ========================== */
        onTokenUpdate: function (oEvent) {
            if (oEvent.getParameter("type") !== "removed") return;

            var oMultiInput = oEvent.getSource();
            var oCtx = oMultiInput.getBindingContext();
            if (!oCtx) return;

            var oData = oCtx.getObject();
            if (!oData || oData.IsActiveEntity !== false) return;

            var aRemovedTokens = oEvent.getParameter("removedTokens");
            var aRemovedKeys = aRemovedTokens.map(function (t) { return t.getKey(); });

            var aTokens = oMultiInput.getTokens();
            var aValues = aTokens
                .map(function (t) { return t.getKey(); })
                .filter(function (k) { return !aRemovedKeys.includes(k); });

            // Deduplicate remaining values before saving
            var aUniqueValues = aValues.filter(function (sVal, iIndex, aSelf) {
                return aSelf.indexOf(sVal) === iIndex;
            });

            oCtx.setProperty("multiInput", aUniqueValues.join("|"));

            if (aUniqueValues.length <= 30) {
                oMultiInput.setValueState(ValueState.None);
                oMultiInput.setValueStateText("");
            }
        }
    };
});