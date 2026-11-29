
import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("HoneyTrace - Stakeholder Enumeration", function () {

    async function deploy() {
        const [admin, beekeeper1, beekeeper2, processor] =
            await ethers.getSigners();

        const honeyTrace = await ethers.deployContract("HoneyTrace");

        return {
            honeyTrace,
            admin,
            beekeeper1,
            beekeeper2,
            processor
        };
    }

    function normalize(addresses: readonly string[]) {
        return addresses.map(a => a.toLowerCase()).sort();
    }

    it("Should enumerate all registered beekeepers", async function () {
        const { honeyTrace, beekeeper1, beekeeper2 } = await deploy();

        const role = await honeyTrace.BEEKEEPER_ROLE();

        await honeyTrace.registerStakeholder(beekeeper1.address, role);
        await honeyTrace.registerStakeholder(beekeeper2.address, role);

        const members = await honeyTrace.getRoleMembers(role);

        expect(
            normalize(members)
        ).to.deep.equal(
            normalize([beekeeper1.address, beekeeper2.address])
        );

        expect(
            await honeyTrace.getRoleMemberCount(role)
        ).to.equal(2n);
    });

    it("Should allow one wallet to hold multiple roles", async function () {
        const { honeyTrace, beekeeper1 } = await deploy();

        const beekeeperRole = await honeyTrace.BEEKEEPER_ROLE();
        const processorRole = await honeyTrace.PROCESSOR_ROLE();

        await honeyTrace.registerStakeholder(
            beekeeper1.address,
            beekeeperRole
        );

        await honeyTrace.registerStakeholder(
            beekeeper1.address,
            processorRole
        );

        expect(
            normalize(await honeyTrace.getRoleMembers(beekeeperRole))
        ).to.deep.equal(normalize([beekeeper1.address]));

        expect(
            normalize(await honeyTrace.getRoleMembers(processorRole))
        ).to.deep.equal(normalize([beekeeper1.address]));
    });

    it("Should remove revoked stakeholders from the member list", async function () {
        const { honeyTrace, beekeeper1, beekeeper2 } = await deploy();

        const role = await honeyTrace.BEEKEEPER_ROLE();

        await honeyTrace.registerStakeholder(beekeeper1.address, role);
        await honeyTrace.registerStakeholder(beekeeper2.address, role);

        await honeyTrace.revokeStakeholder(beekeeper1.address, role);

        const members = await honeyTrace.getRoleMembers(role);

        expect(normalize(members)).to.deep.equal(
            normalize([beekeeper2.address])
        );

        expect(
            await honeyTrace.getRoleMemberCount(role)
        ).to.equal(1n);
    });

    it("Should enumerate the contract administrator", async function () {
        const { honeyTrace, admin } = await deploy();

        const adminRole = await honeyTrace.DEFAULT_ADMIN_ROLE();

        const admins = await honeyTrace.getRoleMembers(adminRole);

        expect(normalize(admins)).to.deep.equal(
            normalize([admin.address])
        );
    });

    it("Should retrieve a stakeholder by index", async function () {
        const { honeyTrace, beekeeper1 } = await deploy();

        const role = await honeyTrace.BEEKEEPER_ROLE();

        await honeyTrace.registerStakeholder(beekeeper1.address, role);

        expect(
            await honeyTrace.getRoleMember(role, 0n)
        ).to.equal(beekeeper1.address);
    });

});
