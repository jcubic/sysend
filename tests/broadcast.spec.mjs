import { test, expect } from '@playwright/test';

for (const transport of ['BroadcastChannel', 'localStorage']) {
    test('broadcasts between tabs using ' + transport, async ({ context, page }) => {
        // Serve both pages from the same origin without starting a web server.
        await context.route('https://sysend.test/', route => route.fulfill({
            contentType: 'text/html',
            body: '<!doctype html><title>sysend test</title>'
        }));
        if (transport === 'localStorage') {
            await context.addInitScript(() => {
                delete window.BroadcastChannel;
            });
        }

        const errors = [];
        context.on('weberror', event => errors.push(event.error().message));
        const receiver = await context.newPage();
        for (const tab of [page, receiver]) {
            await tab.goto('https://sysend.test/');
            await tab.addScriptTag({ path: 'sysend.js' });
        }

        expect(errors).toEqual([]);
        await receiver.evaluate(() => {
            window.messages = [];
            window.sysend.on('update', data => window.messages.push(data));
        });

        await page.evaluate(() => {
            window.sysend.broadcast('other', { value: 0 });
            window.sysend.broadcast('update', { value: 1 });
            window.sysend.broadcast('update', { value: 1 });
        });

        await expect.poll(() => receiver.evaluate(() => window.messages))
            .toEqual([{ value: 1 }, { value: 1 }]);
    });
}
