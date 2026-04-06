using CatalogService as service from '../../srv/service';

// // ── Auto-generated fields — read only ────────────────────────────
// annotate service.Customers with { customerNumber @readonly; }
// annotate service.Products  with { productNumber  @readonly; }   
// annotate service.Orders    with { orderNumber    @readonly; }

// ════════════════════════════════════════════════════════════════════
//  CUSTOMERS
// ════════════════════════════════════════════════════════════════════

annotate service.Customers with @(

    UI.LineItem : [
        { $Type: 'UI.DataField', Value: customerNumber, Label: 'Customer No.'  },
        { $Type: 'UI.DataField', Value: customerName,   Label: 'Customer Name' },
        { $Type: 'UI.DataField', Value: email,          Label: 'Email'         },
        { $Type: 'UI.DataField', Value: phone,          Label: 'Phone'         }
    ],

    UI.HeaderInfo : {
        TypeName       : 'Customer',
        TypeNamePlural : 'Customers',
        Title          : { Value: customerName   },
        Description    : { Value: customerNumber }
    },

    UI.Facets : [
        {
            $Type  : 'UI.ReferenceFacet',
            ID     : 'GeneralInfo',
            Label  : 'General Information',
            Target : '@UI.FieldGroup#General'
        },
        {
            $Type  : 'UI.ReferenceFacet',
            ID     : 'Products',
            Label  : 'Products',
            Target : 'product/@UI.LineItem'
        },
        {
            $Type  : 'UI.ReferenceFacet',
            ID     : 'Orders',
            Label  : 'Orders',
            Target : 'orders/@UI.LineItem'
        }
    ],

    UI.FieldGroup #General : {
        Data : [
            { $Type: 'UI.DataField', Value: customerName,
                Label : '{i18n>CustomerName}',   },
            { $Type: 'UI.DataField', Value: customerNumber,
                Label : '{i18n>CustomerNumber}', },
            { $Type: 'UI.DataField', Value: email,
                Label : '{i18n>Email}',          },
            { $Type: 'UI.DataField', Value: phone,
                Label : '{i18n>Phone}',          }
        ]
    }

);

// ════════════════════════════════════════════════════════════════════
//  PRODUCTS
// ════════════════════════════════════════════════════════════════════

annotate service.Products with @(

    UI.LineItem : [
        { $Type: 'UI.DataField', Value: productNumber, Label: 'Product No.'  },
        { $Type: 'UI.DataField', Value: productName,   Label: 'Product Name' },
        { $Type: 'UI.DataField', Value: category,      Label: 'Category'     },
        { $Type: 'UI.DataField', Value: price,         Label: 'Price'        }
    ],

    UI.HeaderInfo : {
        TypeName       : 'Product',
        TypeNamePlural : 'Products',
        Title          : { Value: productName   },
        Description    : { Value: productNumber }
    },

    UI.Facets : [
        {
            $Type  : 'UI.ReferenceFacet',
            ID     : 'ProductInfo',
            Label  : 'Product Information',
            Target : '@UI.FieldGroup#ProductGeneral'
        }
    ],

    UI.FieldGroup #ProductGeneral : {
        Data : [
            { $Type: 'UI.DataField', Value: productNumber },
            { $Type: 'UI.DataField', Value: productName   },
            { $Type: 'UI.DataField', Value: category      },
            { $Type: 'UI.DataField', Value: price         }
        ]
    }

);

// ════════════════════════════════════════════════════════════════════
//  ORDERS
// ════════════════════════════════════════════════════════════════════

annotate service.Orders with @(

    UI.LineItem : [
        { $Type: 'UI.DataField', Value: orderNumber,  Label: 'Order No.'    },
        { $Type: 'UI.DataField', Value: orderDate,    Label: 'Order Date'   },
        { $Type: 'UI.DataField', Value: quantity,     Label: 'Quantity'     },
        { $Type: 'UI.DataField', Value: totalAmount,  Label: 'Total Amount' }
    ],

    UI.HeaderInfo : {
        TypeName       : 'Order',
        TypeNamePlural : 'Orders',
        Title          : { Value: orderNumber },
        Description    : { Value: orderDate   }
    },

    UI.Facets : [
        {
            $Type  : 'UI.ReferenceFacet',
            ID     : 'OrderInfo',
            Label  : 'Order Information',
            Target : '@UI.FieldGroup#OrderGeneral'
        }
    ],

    UI.FieldGroup #OrderGeneral : {
        Data : [
            { $Type: 'UI.DataField', Value: orderNumber  },
            { $Type: 'UI.DataField', Value: orderDate    },
            { $Type: 'UI.DataField', Value: quantity     },
            { $Type: 'UI.DataField', Value: totalAmount  }
        ]
    }

);