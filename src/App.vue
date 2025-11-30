<template>
  <div id="app">
    <Navbar />
    <router-view />
    <Alert :alertState="alertState" />
  </div>
</template>

<script setup>
import Navbar from '@/components/Navbar.vue';
import Alert from '@/components/Alert.vue';
import { useAlert } from '@/composables/useAlert';

const { alertState } = useAlert();
</script>

