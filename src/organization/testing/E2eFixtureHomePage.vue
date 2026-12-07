<template>
  <q-page padding>
    <h1>{{ $t('home.heading') }}</h1>
    <p>{{ $t('home.description') }}</p>
    <q-btn color="primary" no-caps :label="$t('home.to_events')" to="/events" />
  </q-page>
</template>
