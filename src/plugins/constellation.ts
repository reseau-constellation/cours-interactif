import type { App } from "vue";

import { créerConstellation, obtenirOptionsLibp2p } from "@constl/ipa";
import { ADRESSE_RELAI } from "@/const";

export default {
  install: (app: App) => {
    const client = créerConstellation({
      services: {
        hélia: {
          libp2p: ADRESSE_RELAI
            ? obtenirOptionsLibp2p({
                pairsParDéfaut: [ADRESSE_RELAI],
              })
            : undefined,
        },
      },
    });
    app.config.globalProperties.$constl = client;
    app.provide("constl", client);
  },
};
