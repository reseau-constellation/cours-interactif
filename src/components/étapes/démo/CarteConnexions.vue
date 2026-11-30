<template>
  <v-dialog v-model="dialogue">
    <template #activator="{ props: propsActivateur }">
      <slot name="activator" v-bind="{ props: propsActivateur }" />
    </template>
    <v-card class="mx-auto">
      <v-card-item>
        <v-card-title> Infos </v-card-title>
      </v-card-item>
      <v-card-text>
        <v-list>
          <v-list-subheader>Mon Id Constellation</v-list-subheader>
          <v-list-item>{{ monIdCompte }}</v-list-item>
          <v-list-subheader>Connexions Constellation</v-list-subheader>
          <v-list-item v-for="c in membres" :title="c.idCompte"> </v-list-item>
          <v-list-subheader>Mon Id Libp2p</v-list-subheader>
          <v-list-item>{{ monIdLibp }}</v-list-item>
          <v-list-subheader>Connexions SFIP</v-list-subheader>
          <v-list-item
            v-for="c in connexionsSfip"
            :title="c.pair"
            :subtitle="c.adresses[0]"
          >
          </v-list-item>
        </v-list>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>
<script setup lang="ts">
import { utiliserConstellation } from "@/composables/données";
import { ref } from "vue";
import { obt, suivre } from "@constl/vue";

const dialogue = ref(false);

const constl = utiliserConstellation();
const connexionsSfip = suivre(constl.réseau.suivreConnexionsLibp2p);
const monIdLibp = obt(constl.compte.obtIdLibp2p);

const monIdCompte = suivre(constl.compte.suivreIdCompte);
const membres = suivre(constl.réseau.suivreConnexionsComptes);
</script>
