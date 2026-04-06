sap.ui.define([
    "sap/ui/core/Item",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Item, Filter, FilterOperator, MessageToast, MessageBox) {
    "use strict";

    var _oSelect     = null;
    var _sCustomerID = null;
    var _oModel      = null;
    var _bJustSaved  = false;

    function loadVersions(oSelect, sCustomerID, oModel, bForceLatest) {
        if (!sCustomerID || !oModel) return;
        oSelect.setBusy(true);

        oModel.bindList(
            "/CustomerSnapshots",
            undefined, undefined,
            [new Filter("customer_ID", FilterOperator.EQ, sCustomerID)],
            { $orderby: "versionNo desc" }
        ).requestContexts(0, 100).then(function (aContexts) {

            var sCurrentKey = oSelect.getSelectedKey();
            var nPrevCount  = oSelect.getItems().length;
            oSelect.removeAllItems();

            if (!aContexts.length) {
                oSelect.setPlaceholder("No versions yet");
                oSelect.setValue("");
                oSelect.setBusy(false);
                return;
            }

            aContexts.forEach(function (oCtx) {
                var o = oCtx.getObject();
                oSelect.addItem(new Item({
                    key  : String(o.versionNo),
                    text : o.versionLabel
                }));
            });

            var aItems    = oSelect.getItems();
            var nNewCount = aItems.length;

            // Force latest after save or new version appeared
            if (bForceLatest || _bJustSaved || nNewCount > nPrevCount || !sCurrentKey) {
                oSelect.setSelectedItem(aItems[0]);
                _bJustSaved = false;
            } else if (oSelect.getItemByKey(sCurrentKey)) {
                oSelect.setSelectedKey(sCurrentKey);
            } else {
                oSelect.setSelectedItem(aItems[0]);
            }

            console.log("✅ Loaded " + aContexts.length + " versions for " + sCustomerID);
            oSelect.setBusy(false);

        }).catch(function (err) {
            console.error("❌ Failed:", err.message || err);
            oSelect.setBusy(false);
        });
    }

    function initLoad(oSelect, oData) {
        _oSelect     = oSelect;
        _sCustomerID = oData.context.getProperty("ID");
        _oModel      = oData.model;

        // Get customer's current version from binding context
        var nCurrentVersion = oData.context.getProperty("version");

        oSelect.setBusy(true);

        oData.model.bindList(
            "/CustomerSnapshots",
            undefined, undefined,
            [new Filter("customer_ID", FilterOperator.EQ, _sCustomerID)],
            { $orderby: "versionNo desc" }
        ).requestContexts(0, 100).then(function (aContexts) {

            oSelect.removeAllItems();

            if (!aContexts.length) {
                // New customer — no saves yet
                oSelect.setPlaceholder("No versions yet");
                oSelect.setValue("");
                oSelect.setBusy(false);
                return;
            }

            aContexts.forEach(function (oCtx) {
                var o = oCtx.getObject();
                oSelect.addItem(new Item({
                    key  : String(o.versionNo),
                    text : o.versionLabel
                }));
            });

            // Select the version that matches the current customer data
            if (nCurrentVersion && oSelect.getItemByKey(String(nCurrentVersion))) {
                oSelect.setSelectedKey(String(nCurrentVersion));
            } else {
                oSelect.setSelectedItem(oSelect.getItems()[0]);
            }

            console.log("✅ Initial load — version: " + nCurrentVersion);
            oSelect.setBusy(false);

        }).catch(function (err) {
            console.error("❌ Init load failed:", err.message || err);
            oSelect.setBusy(false);
        });

        startPolling(oSelect);
    }

    function restoreVersion(oSelect, sCustomerID, oModel, sKey, sText) {
        var oActionBinding = oModel.bindContext("/restoreVersion(...)");
        oActionBinding.setParameter("customerID", sCustomerID);
        oActionBinding.setParameter("versionNo",  parseInt(sKey));

        oActionBinding.execute().then(function () {
            oModel.refresh();
            setTimeout(function () {
                refreshPageBindings(oSelect);
                loadVersions(oSelect, sCustomerID, oModel, false);
            }, 500);
            MessageToast.show("✅ Now showing: " + sText);
        }).catch(function (err) {
            console.error("Auto-restore failed:", err.message);
            oModel.refresh();
            setTimeout(function () {
                refreshPageBindings(oSelect);
                loadVersions(oSelect, sCustomerID, oModel, false);
            }, 500);
        });
    }

    function refreshPageBindings(oSelect) {
        var oControl = oSelect;
        while (oControl && !oControl.isA("sap.ui.core.mvc.View")) {
            oControl = oControl.getParent();
        }
        if (!oControl) {
            if (_oModel) _oModel.refresh();
            return;
        }
        var oCtx = oControl.getBindingContext();
        if (oCtx) oCtx.refresh();
        oControl.findAggregatedObjects(true, function (oObj) {
            if (oObj.getBinding && oObj.getBinding("items")) {
                oObj.getBinding("items").refresh();
            }
            if (oObj.getBinding && oObj.getBinding("rows")) {
                oObj.getBinding("rows").refresh();
            }
        });
    }

    function getBinding(oControl) {
        var oCurrent = oControl;
        while (oCurrent && !oCurrent.getBindingContext()) {
            oCurrent = oCurrent.getParent();
        }
        return {
            context : oCurrent ? oCurrent.getBindingContext() : null,
            model   : oCurrent ? oCurrent.getModel()          : null
        };
    }

    function getSelect(oSource) {
        var oFlexBox = oSource.getParent();
        var aItems   = oFlexBox.getItems();
        for (var i = 0; i < aItems.length; i++) {
            if (aItems[i].isA("sap.m.ComboBox")) return aItems[i];
        }
        return null;
    }

    function startPolling(oSelect) {
        if (window._versionPollInterval) {
            clearInterval(window._versionPollInterval);
        }
        window._versionPollInterval = setInterval(function () {
            var oData = getBinding(oSelect);
            if (!oData.context || !oData.model) return;
            var sID = oData.context.getProperty("ID");
            if (!sID) return;
            loadVersions(oSelect, sID, oData.model, false);
        }, 3000);
    }

    window.addEventListener("hashchange", function () {
        _bJustSaved = true;
    });

    return {

        onLoadItems: function (oEvent) {
            var oSelect = oEvent.getSource();
            var oData   = getBinding(oSelect);

            if (!oData.context || !oData.model) {
                // Context not ready yet — retry after 500ms
                setTimeout(function () {
                    var oData2 = getBinding(oSelect);
                    if (oData2.context && oData2.model) {
                        initLoad(oSelect, oData2);
                    }
                }, 500);
                return;
            }

            initLoad(oSelect, oData);
        },

        onDeleteVersion: function (oEvent) {
            var oSelect = getSelect(oEvent.getSource());
            if (!oSelect) return;

            var sKey  = oSelect.getSelectedKey();
            var sText = oSelect.getValue();

            if (!sKey) {
                MessageBox.warning("Please select a version to delete.");
                return;
            }

            var oData       = getBinding(oSelect);
            var oModel      = oData.model;
            var sCustomerID = oData.context.getProperty("ID");

            MessageBox.confirm(
                "Delete " + sText + "? This cannot be undone.",
                {
                    title   : "Delete Version",
                    onClose : function (sAction) {
                        if (sAction !== MessageBox.Action.OK) return;

                        var oActionBinding = oModel.bindContext("/deleteVersion(...)");
                        oActionBinding.setParameter("customerID", sCustomerID);
                        oActionBinding.setParameter("versionNo",  parseInt(sKey));

                        oActionBinding.execute().then(function () {
                            MessageToast.show("✅ " + sText + " deleted");

                            var aItems = oSelect.getItems();
                            for (var i = 0; i < aItems.length; i++) {
                                if (aItems[i].getKey() === sKey) {
                                    oSelect.removeItem(aItems[i]);
                                    break;
                                }
                            }

                            var aRemaining = oSelect.getItems();
                            if (aRemaining.length) {
                                var oNext    = aRemaining[0];
                                var sNextKey = oNext.getKey();
                                var sNextTxt = oNext.getText();
                                oSelect.setSelectedItem(oNext);
                                restoreVersion(oSelect, sCustomerID, oModel, sNextKey, sNextTxt);
                            } else {
                                oModel.refresh();
                                setTimeout(function () {
                                    refreshPageBindings(oSelect);
                                    loadVersions(oSelect, sCustomerID, oModel, false);
                                }, 500);
                            }

                        }).catch(function (err) {
                            MessageBox.error("Delete failed: " + err.message);
                        });
                    }
                }
            );
        },

        onVersionChange: function (oEvent) {
            var oItem = oEvent.getParameter("selectedItem");
            if (!oItem) return;

            var sKey    = oItem.getKey();
            var sText   = oItem.getText();
            var oSelect = oEvent.getSource();
            _oSelect    = oSelect;

            var oData    = getBinding(oSelect);
            _oModel      = oData.model;
            _sCustomerID = oData.context.getProperty("ID");

            MessageToast.show("Loading " + sText + "...");

            var oActionBinding = _oModel.bindContext("/restoreVersion(...)");
            oActionBinding.setParameter("customerID", _sCustomerID);
            oActionBinding.setParameter("versionNo",  parseInt(sKey));

            oActionBinding.execute().then(function () {
                refreshPageBindings(oSelect);
                loadVersions(oSelect, _sCustomerID, _oModel, false);
                MessageToast.show("✅ Restored: " + sText);
            }).catch(function (err) {
                MessageBox.error("Restore failed: " + err.message);
            });
        }
    };

});