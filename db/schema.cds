namespace dummy.project1;

using {
    cuid,
    managed
} from '@sap/cds/common';

// ─── Customers ────────────────────────────────────────────────────
@cds.persistence.journal
entity Customers : cuid, managed {
    customerNumber : String(20) @plugin.numberrange.rangeid: 'CUSTOMERID';
    customerName   : String(100);
    email          : String(100);
    phone          : String(20);
    version        : Integer default 1; // ← ADD THIS
    product        : Composition of many Products
                         on product.customer = $self;
    orders         : Composition of many Orders
                         on orders.customer = $self;
    snapshots      : Composition of many CustomerSnapshots // ← ADD THIS
                         on snapshots.customer = $self;
}

// ─── CustomerSnapshots ────────────────────────────────────────────
entity CustomerSnapshots : cuid, managed {

    versionNo        : Integer;
    versionLabel     : String(50);
    snapshotDate     : DateTime;

    // Customer fields
    customerName     : String(100);
    email            : String(100);
    phone            : String(20);

    // Child snapshots
    productSnapshots : Composition of many ProductSnapshots
                           on productSnapshots.snapshot = $self;
    orderSnapshots   : Composition of many OrderSnapshots
                           on orderSnapshots.snapshot = $self;
    customer         : Association to Customers;
}

// ─── ProductSnapshots ─────────────────────────────────────────────
entity ProductSnapshots : cuid {
    snapshot      : Association to CustomerSnapshots;
    productNumber : String(20);
    productName   : String(100);
    category      : String(50);
    price         : Decimal(10, 2);
}

// ─── OrderSnapshots ───────────────────────────────────────────────
entity OrderSnapshots : cuid {
    snapshot    : Association to CustomerSnapshots;
    orderNumber : String(20);
    orderDate   : Date;
    quantity    : Integer;
    totalAmount : Decimal(10, 2);
}

// ─── Products ─────────────────────────────────────────────────────
@cds.persistence.journal
entity Products : cuid, managed {
    @plugin.numberrange.rangeid      : 'PRODUCTID'
    @UI.selectionField               : [{position: 10}]
    @Consumption.filter.selectionType: #RANGE
    productNumber : String(20);
    customer      : Association to Customers;
    category      : String(50);
    multiInput    : String(500);
    price         : Decimal(10, 2);
    productName   : String(100);

 MultiType:Association to MultiType; 
}

// ─── Orders ───────────────────────────────────────────────────────
@cds.persistence.journal
entity Orders : cuid, managed {
    orderNumber : String(20) @plugin.numberrange.rangeid: 'ORDERID';
    customer    : Association to Customers;
    orderDate   : Date;
    quantity    : Integer;
    totalAmount : Decimal(10, 2);
}

entity MultiType {
  key Code : String;
  name : String;
}
