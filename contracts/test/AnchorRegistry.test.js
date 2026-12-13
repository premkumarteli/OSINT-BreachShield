const assert = require("node:assert/strict");
const { ethers } = require("hardhat");

describe("AnchorRegistry", function () {
  it("anchors a 32-byte Merkle root, tracks totalAnchored, and verifies block number", async function () {
    const AnchorRegistry = await ethers.getContractFactory("AnchorRegistry");
    const registry = await AnchorRegistry.deploy();
    await registry.waitForDeployment();

    const root = ethers.keccak256(ethers.toUtf8Bytes("breachshield_merkle_root_1"));
    assert.equal(await registry.verify(root), 0n);

    const tx = await registry.anchor(root);
    await tx.wait();

    const blockNum = await registry.verify(root);
    assert.ok(blockNum > 0n, "verify(root) should return positive block number");
    assert.equal(await registry.getTotalAnchored(), 1n);
  });

  it("rejects zero root and duplicate Merkle roots", async function () {
    const AnchorRegistry = await ethers.getContractFactory("AnchorRegistry");
    const registry = await AnchorRegistry.deploy();
    await registry.waitForDeployment();

    await assert.rejects(
      registry.anchor(ethers.ZeroHash),
      /Root cannot be zero/
    );

    const root = ethers.keccak256(ethers.toUtf8Bytes("breachshield_merkle_root_2"));
    await (await registry.anchor(root)).wait();

    await assert.rejects(
      registry.anchor(root),
      /Root already anchored/
    );
  });
});
