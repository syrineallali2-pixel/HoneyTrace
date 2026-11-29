import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("HoneyTraceModule", (m) => {

    const honeyTrace = m.contract("HoneyTrace");

    return {
        honeyTrace
    };

});