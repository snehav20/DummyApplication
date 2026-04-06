sap.ui.define([
    "sap/ui/core/Item",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Item, Filter, FilterOperator, MessageToast, MessageBox) {
    "use strict";

    return {

        onInit: function (oEvent) {
            // Get the Select control
            var oSelect = this.getView
                ? this.getView().byId("versionSelect")
                : sap.ui.core.Fragment.byId("versionSelect");

            if (!oSelect) return;

            var oView = oSelect.getParent().getParent().getParent();

            // Wait for binding context to be available
            oView.attachEventOnce("modelContextChange", function () {
                this._loadVersions(oView);
            }.bind(this));
        },

        _loadVersions: function (oView) {
            var oModel      = oView.getModel();
            var oContext    = oView.getBindingContext();
            if (!oContext) return;

            var sCustomerID = oContext.getProperty("ID");

            // Add "Latest" first
            var oSelect = oView.byId("versionSelect");
            if (!oSelect) return;

            oSelect.removeAllItems();
            oSelect.addItem(new Item({ key: "latest", text: "Latest" }));

            // Fetch snapshots from backend
            var oListBinding = oModel.bindList(
                "/CustomerSnapshots",
                null, null,
                [new Filter("customer_ID", FilterOperator.EQ, sCustomerID)],
                { $orderby: "versionNo desc" }
            );

            oListBinding.requestContexts(0, 100).then(function (aContexts) {
                aContexts.forEach(function (oCtx) {
                    var oSnap = oCtx.getObject();
                    oSelect.addItem(new Item({
                        key  : String(oSnap.versionNo),
                        text : oSnap.versionLabel
                    }));
                });
                oSelect.setSelectedKey("latest");
            }).catch(function (err) {
                console.error("Failed to load versions:", err);
            });
        },

        onVersionChange: function (oEvent) {
            var sKey    = oEvent.getParameter("selectedItem").getKey();
            var sText   = oEvent.getParameter("selectedItem").getText();
            var oSelect = oEvent.getSource();
            var oView   = oSelect.getParent().getParent().getParent();

            if (sKey === "latest") {
                oView.getBindingContext().refresh();
                MessageToast.show("Showing latest version");
                return;
            }

            var oModel      = oView.getModel();
            var sCustomerID = oView.getBindingContext().getProperty("ID");

            // Call restoreVersion action
            var oActionBinding = oModel.bindContext(
                "/restoreVersion(...)"
            );
            oActionBinding.setParameter("customerID", sCustomerID);
            oActionBinding.setParameter("versionNo", parseInt(sKey));

            oActionBinding.execute().then(function () {
                oView.getBindingContext().refresh();
                MessageToast.show("Restored: " + sText);
            }).catch(function (err) {
                MessageBox.error("Restore failed: " + err.message);
            });
        }

    };
});