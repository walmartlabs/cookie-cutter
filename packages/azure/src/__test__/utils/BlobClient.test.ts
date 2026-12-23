/*
Copyright (c) Walmart Inc.

This source code is licensed under the Apache 2.0 license found in the
LICENSE file in the root directory of this source tree.
*/

import { BlockBlobClient } from "@azure/storage-blob";
import { SpanContext } from "opentracing";
import { createBlobClient } from "../..";

describe("BlobClient.write", () => {
    const config = { container: "files", connectionString: "UseDevelopmentStorage=true" };

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("passes a fresh timeout signal to each upload", async () => {
        const upload = jest
            .spyOn(BlockBlobClient.prototype, "upload")
            .mockRejectedValue(new Error("failed"));
        const timeout = jest.spyOn(AbortSignal, "timeout");
        const options = { ...config, requestTimeout: 500 };
        const client = createBlobClient(options);

        for (const id of ["first", "second"]) {
            await expect(client.write(new SpanContext(), id, "é")).rejects.toThrow("failed");
        }

        expect(timeout).toHaveBeenCalledWith(500);
        expect(upload.mock.calls[0][2].abortSignal).toBe(timeout.mock.results[0].value);
        expect(upload.mock.calls[1][2].abortSignal).not.toBe(upload.mock.calls[0][2].abortSignal);
    });

    it.each([-1, 0.5, 2147483648])("rejects invalid timeout %s", (requestTimeout) => {
        expect(() => createBlobClient({ ...config, requestTimeout })).toThrow(RangeError);
    });

    it.each([{}, { requestTimeout: 0 }])("keeps the SDK defaults for %j", async (options) => {
        const upload = jest
            .spyOn(BlockBlobClient.prototype, "upload")
            .mockRejectedValue(new Error("failed"));
        const client = createBlobClient({ ...config, ...options });
        await expect(client.write(new SpanContext(), "id", "é")).rejects.toThrow("failed");
        expect(upload.mock.calls[0][2]).toBeUndefined();
    });
});
