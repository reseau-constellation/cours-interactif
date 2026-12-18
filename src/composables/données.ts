import { computed, inject, unref } from "vue";
import median from "just-median";

import { InfoObservation, données, stations } from "@/données/népal";
import { Constellation } from "@constl/ipa";
import {
  ID_TABLEAU,
  ID_COL_HORO,
  ID_COL_ID,
  ID_COL_LAT,
  ID_COL_LONG,
  ID_COL_PRECIP,
  ID_NUÉE_DONNÉES,
  SCHÉMA_DONNÉES,
  ÉlémentDonnéesPluvio,
} from "@/const";

import { suivre } from "@constl/vue";

export const utiliserConstellation = (): Constellation => {
  const constl = inject<Constellation>("constl");
  if (constl) return constl;
  throw new Error("Constellation n'est pas trouvable.");
};

const moyenne = (x: number[]) => {
  return x.reduce((a, b) => a + b, 0) / x.length;
};

const écartType = (x: number[]) => {
  const mu = moyenne(x);
  return (
    Math.sqrt(x.map((y) => (y - mu) ** 2).reduce((a, b) => a + b, 0)) / x.length
  ); // À faire: vérifier
};

export const utiliserDonnées = () => {
  const constl = utiliserConstellation();

  const idBdDonnées = suivre(constl.bds.suivreBdUnique, {
    schéma: SCHÉMA_DONNÉES,
  });

  const numérisées = suivre(constl.nuées.tableaux.suivreDonnées, {
    idStructure: ID_NUÉE_DONNÉES,
    idTableau: ID_TABLEAU,
    filtresBds: { ignorerAutorisation: true }, // À faire
  });
  const bdsCorresp = suivre(constl.nuées.suivreBds, {
    idNuée: ID_NUÉE_DONNÉES,
  });

  const utiliserDonnéesStation = ({ idStation }: { idStation: string }) =>
    computed(() => {
      if (!numérisées.value) return undefined;
      const station = obtStationParId({ id: idStation });
      const latStation = station?.coords[0];
      const longStation = station?.coords[1];

      const numériséesStation = numérisées.value.filter(
        (d) =>
          d.données.données[ID_COL_LAT] === latStation &&
          d.données.données[ID_COL_LONG] === longStation,
      );

      const dates = [
        ...new Set(
          numériséesStation.map((d) => d.données.données[ID_COL_HORO]),
        ),
      ];
      const parDates = dates.map((d) => ({
        date: d,
        vals: numériséesStation
          .filter((x) => x.données.données[ID_COL_HORO] === d)
          .map((x) => x.données.données[ID_COL_PRECIP]),
      }));

      const médianeParDate = parDates
        .map((d) => ({ date: d.date, précip: median(d.vals) }))
        .toSorted((a, b) => (a.date > b.date ? 1 : -1));

      return médianeParDate;
    });

  const obtStationParId = ({ id }: { id: string }) => {
    return stations.find((s) => s.id === id);
  };

  const obtObservationParId = ({ id }: { id?: string }) => {
    return données.find((o) => o.id === id);
  };

  const contribuer = async ({
    précip,
    obs,
  }: {
    précip: number;
    obs: InfoObservation;
  }) => {
    const station = obtStationParId({ id: obs.station });
    if (!station)
      throw new Error(`Station ${obs.station} introuvable dans les données.`);

    if (!idBdDonnées.value)
      throw new Error("Base de données locales pas encore initialisée");

    return await constl.bds.tableaux.ajouterÉléments({
      idStructure: idBdDonnées.value,
      idTableau: ID_TABLEAU,
      éléments: [
        {
          [ID_COL_ID]: obs.id,
          [ID_COL_HORO]: obs.horo,
          [ID_COL_LAT]: station.coords[0],
          [ID_COL_LONG]: station.coords[1],
          [ID_COL_PRECIP]: précip,
        },
      ],
    });
  };

  const mesContributions = suivre(
    constl.bds.tableaux.suivreDonnées<ÉlémentDonnéesPluvio>,
    {
      idStructure: computed(()=>idBdDonnées.value),
      idTableau: ID_TABLEAU,
    },
  );

  const choisirObservationAléatoire = ({
    idStation,
    idPrésente,
  }: { idStation?: string; idPrésente?: string } = {}) => {
    // Uniquement inclure celles auxquelles on n'a pas déjà contribué nous-mêmes
    const pasEncoreContribuées = données
      .filter(
        (d) =>
          !mesContributions.value?.find((c) => c.données[ID_COL_ID] === d.id),
      )
      .filter((d) => !idStation || d.station === idStation)
      .filter((d) => d.id !== idPrésente);

    // const parNContributions = pasEncoreVues.map(p=>[{d: p, n: numérisées.value?.filter(x=>x.élément.données[ID_COL_ID] === p.id)}])

    // À faire : prioriser par n observations et par valeur Z
    // const mu = moyenne(numérisées.value?.map(d => d.élément.données[ID_COL_PRECIP]));
    // const sigma = écartType(numérisées.value);
    return pasEncoreContribuées[
      Math.floor(Math.random() * pasEncoreContribuées.length)
    ];
  };

  const effacer = async (id: string) => {
    if (!idBdDonnées.value)
      throw new Error("Base de données locales pas encore initialisée");

    return await constl.bds.tableaux.effacerÉlément({
      idStructure: idBdDonnées.value,
      idTableau: ID_TABLEAU,
      idÉlément: id,
    });
  };

  const imageDeDonnée = (id: string) => {
    return données.find((d) => d.id === id)?.image;
  };

  const exporterDonnées = async () => {
    if (!idBdDonnées.value)
      throw new Error("Base de données locales pas encore initialisée");
    await constl.nuées.exporterÀFichier({
      idNuée: ID_NUÉE_DONNÉES,
      langues: ["fra"],
      idsTableaux: [ID_TABLEAU],
      formatDocu: "ods",
      inclureDocuments: false,
      filtresBds: {
        ignorerAutorisation: true, // À faire
      },
    });
  };

  const effacerDonnées = async () => {
    if (!idBdDonnées.value)
      throw new Error("Base de données locales pas encore initialisée");
    const idBdDonnéesExistante = idBdDonnées.value;

    const données = unref(mesContributions.value);
    if (données)
      await Promise.all(
        données.map((d) =>
          constl.bds.tableaux.effacerÉlément({
            idStructure: idBdDonnéesExistante,
            idTableau: ID_TABLEAU,
            idÉlément: d.id,
          }),
        ),
      );
  };

  return {
    toutesPhotos: données,
    numérisées,
    utiliserDonnéesStation,
    choisirObservationAléatoire,
    contribuer,
    effacer,
    imageDeDonnée,
    idBdDonnées,
    mesContributions,
    exporterDonnées,
    bdsCorresp,
    effacerDonnées,
  };
};
