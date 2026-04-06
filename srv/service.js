const cds = require('@sap/cds');

module.exports = cds.service.impl(async function () {

    const {
        Customers,
        CustomerSnapshots,
        ProductSnapshots,
        OrderSnapshots,
        Products,
        Orders
    } = this.entities;

    // ── Auto-snapshot on SAVE ─────────────────────────────────────
    this.after('SAVE', Customers, async (data) => {
        if (!data.ID) return;

        try {
            const lastSnap = await SELECT.one.from(CustomerSnapshots)
                .where({ customer_ID: data.ID })
                .orderBy({ versionNo: 'desc' });

            const nextVersion = lastSnap ? lastSnap.versionNo + 1 : 1;

            const now = new Date();
            const label = `Version ${nextVersion} — ${now.toLocaleDateString('en-GB', {
                day: '2-digit', month: 'short', year: 'numeric'
            })}`;

            // Create snapshot record
            const snapID = cds.utils.uuid();
            await INSERT.into(CustomerSnapshots).entries({
                ID           : snapID,
                customer_ID  : data.ID,
                versionNo    : nextVersion,
                versionLabel : label,
                customerName : data.customerName,
                email        : data.email,
                phone        : data.phone,
                snapshotDate : now.toISOString()
            });

            // Snapshot products
            const products = await SELECT.from(Products)
                .where({ customer_ID: data.ID });

            if (products.length) {
                await INSERT.into(ProductSnapshots).entries(
                    products.map(p => ({
                        ID            : cds.utils.uuid(),
                        snapshot_ID   : snapID,
                        productNumber : p.productNumber,
                        productName   : p.productName,
                        category      : p.category,
                        price         : p.price
                    }))
                );
            }

            // Snapshot orders
            const orders = await SELECT.from(Orders)
                .where({ customer_ID: data.ID });

            if (orders.length) {
                await INSERT.into(OrderSnapshots).entries(
                    orders.map(o => ({
                        ID          : cds.utils.uuid(),
                        snapshot_ID : snapID,
                        orderNumber : o.orderNumber,
                        orderDate   : o.orderDate,
                        quantity    : o.quantity,
                        totalAmount : o.totalAmount
                    }))
                );
            }

            // Update version on customer
            await UPDATE(Customers)
                .set({ version: nextVersion })
                .where({ ID: data.ID });

            console.log(`✅ Snapshot created: ${label}`);

        } catch (err) {
            console.error('❌ Snapshot failed:', err);
        }
    });

    // ── Restore version ───────────────────────────────────────────
    this.on('restoreVersion', async (req) => {
        const { customerID, versionNo } = req.data;

        const snap = await SELECT.one.from(CustomerSnapshots)
            .where({ customer_ID: customerID, versionNo: versionNo });

        if (!snap) return req.error(404, 'Version not found');

        // Restore customer
        await UPDATE(Customers)
            .set({
                customerName : snap.customerName,
                email        : snap.email,
                phone        : snap.phone
            })
            .where({ ID: customerID });

        // Restore products
        const productSnaps = await SELECT.from(ProductSnapshots)
            .where({ snapshot_ID: snap.ID });

        await DELETE.from(Products).where({ customer_ID: customerID });

        if (productSnaps.length) {
            await INSERT.into(Products).entries(
                productSnaps.map(p => ({
                    ID            : cds.utils.uuid(),
                    customer_ID   : customerID,
                    productNumber : p.productNumber,
                    productName   : p.productName,
                    category      : p.category,
                    price         : p.price
                }))
            );
        }

        // Restore orders
        const orderSnaps = await SELECT.from(OrderSnapshots)
            .where({ snapshot_ID: snap.ID });

        await DELETE.from(Orders).where({ customer_ID: customerID });

        if (orderSnaps.length) {
            await INSERT.into(Orders).entries(
                orderSnaps.map(o => ({
                    ID          : cds.utils.uuid(),
                    customer_ID : customerID,
                    orderNumber : o.orderNumber,
                    orderDate   : o.orderDate,
                    quantity    : o.quantity,
                    totalAmount : o.totalAmount
                }))
            );
        }

        return SELECT.one.from(Customers).where({ ID: customerID });
    });

    // ── Delete version ────────────────────────────────────────────
    this.on('deleteVersion', async (req) => {
        const { customerID, versionNo } = req.data;

        const snap = await SELECT.one.from(CustomerSnapshots)
            .where({ customer_ID: customerID, versionNo: versionNo });

        if (!snap) return req.error(404, 'Version not found');

        // Delete child snapshots first
        await DELETE.from(ProductSnapshots).where({ snapshot_ID: snap.ID });
        await DELETE.from(OrderSnapshots).where({ snapshot_ID: snap.ID });
        await DELETE.from(CustomerSnapshots).where({ ID: snap.ID });

        console.log(`🗑️ Deleted version ${versionNo}`);
        return true;
    });

});