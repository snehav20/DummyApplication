sap.ui.define([
    "sap/ui/comp/valuehelpdialog/ValueHelpDialog"
], function (ValueHelpDialog) {
    "use strict";

    return {

        onValueHelp: function (oEvent) {

            const oInput = oEvent.getSource();

            const oDialog = new ValueHelpDialog({
                title: "Define Conditions",
                supportRanges: true,
                supportRangesOnly: true,
                key: "productNumber",
                descriptionKey: "productNumber",

                ok: function (oControlEvent) {

                    const aTokens = oControlEvent.getParameter("tokens");

                    const sValue = aTokens.map(function (token) {
                        return token.getText();
                    }).join(", ");

                    oInput.setValue(sValue);

                    oDialog.close();
                },

                cancel: function () {
                    oDialog.close();
                }
            });

            oDialog.setRangeKeyFields([
                {
                    label: "Product Number",
                    key: "productNumber",
                    type: "string",
                    typeInstance: new sap.ui.model.type.String()
                }
            ]);

            oDialog.open();

        }

    };

});