sap.ui.define([
    "sap/ui/core/mvc/ControllerExtension"
], function (ControllerExtension) {
    "use strict";

    return ControllerExtension.extend("customer.ext.controller.Objectcontroller", {

        override: {
            routing: {
                onAfterBinding: async function () {
                    const that = this;

                    // =====================================================
                    // ✅ STEP 1: Helper — retry until element found
                    // =====================================================
                    const waitForElement = (sId, iMaxRetries = 20, iDelay = 300) => {
                        return new Promise((resolve, reject) => {
                            let iCount = 0;
                            const interval = setInterval(() => {
                                const oEl = sap.ui.core.Element.getElementById(sId);
                                if (oEl) {
                                    clearInterval(interval);
                                    resolve(oEl);
                                } else if (++iCount >= iMaxRetries) {
                                    clearInterval(interval);
                                    reject(new Error(`Not found: ${sId}`));
                                }
                            }, iDelay);
                        });
                    };

                    // =====================================================
                    // ✅ STEP 2: Wait for toolbar
                    // =====================================================
                    let oToolbar;
                    try {
                        oToolbar = await waitForElement(
                            "customer::CustomersObjectPage--fe::table::product::LineItem-toolbar"
                        );
                    } catch (e) {
                        console.error("❌ Toolbar not found:", e.message);
                        return;
                    }

                    // =====================================================
                    // ✅ STEP 3: Destroy stale radio from previous navigation
                    // =====================================================
                    const oOldRadio = sap.ui.core.Element.getElementById("customerProductRadioGroupId");
                    if (oOldRadio) {
                        oOldRadio.destroy();
                        console.log("♻️ Old radio destroyed");
                    }

                    // =====================================================
                    // ✅ STEP 4: Restore last saved selection (default MGSP)
                    // =====================================================
                    const savedIndex = localStorage.getItem("customerProductRadioSelection");
                    const finalIndex = savedIndex !== null ? parseInt(savedIndex) : 0;

                    // =====================================================
                    // ✅ STEP 5: Build RadioButtonGroup
                    // =====================================================
                    const oRadio = new sap.m.RadioButtonGroup("customerProductRadioGroupId", {
                        columns: 2,
                        selectedIndex: finalIndex,
                        buttons: [
                            new sap.m.RadioButton({ text: "MGSP" }),
                            new sap.m.RadioButton({ text: "Value Fit" })
                        ],
                        select: (oEvent) => {
                            const iIndex = oEvent.getParameter("selectedIndex");

                            // ✅ Persist selection
                            localStorage.setItem("customerProductRadioSelection", iIndex);

                            // ✅ Update column header on radio change
                            if (iIndex === 0) {
                                that._updateMultiInputColumnHeader("MGSP");
                            } else {
                                that._updateMultiInputColumnHeader("Value Fit");
                            }
                        }
                    });

                    // =====================================================
                    // ✅ STEP 6: Wrap in ActionToolbarAction and inject
                    //            (only valid method for sap.ui.mdc.ActionToolbar)
                    // =====================================================
                    const oAction = new sap.ui.mdc.actiontoolbar.ActionToolbarAction({
                        action: oRadio,
                        layoutInformation: {
                            aggregationName: "end",
                            alignment: sap.ui.core.HorizontalAlign.End
                        }
                    });

                    oToolbar.addAction(oAction);
                    console.log("✅ Radio injected into toolbar at index:", finalIndex);

                    // =====================================================
                    // ✅ STEP 7: Apply column header after render settles
                    // =====================================================
                    setTimeout(() => {
                        if (finalIndex === 0) {
                            that._updateMultiInputColumnHeader("MGSP");
                        } else {
                            that._updateMultiInputColumnHeader("Value Fit");
                        }
                    }, 500);
                }
            }
        },

        // =================================================================
        // ✅ Updates MultiInput column header based on selected radio mode
        //    sap.m.Column requires a Control object — NOT a plain string
        // =================================================================
        _updateMultiInputColumnHeader: function (sMode) {
            const sColumnId =
                "customer::CustomersObjectPage--fe::table::product::LineItem::C::CustomColumn::MultiInput-innerColumn";

            const oColumn = sap.ui.core.Element.getElementById(sColumnId);

            if (!oColumn) {
                console.warn("⚠️ Column not found:", sColumnId);
                return;
            }

            // ✅ sap.m.Column.setHeader() requires a control, not a plain string
            const sLabel = sMode === "MGSP" ? "MGSP " : "Value Fit";
            oColumn.setHeader(new sap.m.Text({ text: sLabel }));
            oColumn.setTooltip(sLabel);
            console.log("✅ Column header updated →", sLabel);
        }

    });
});