<template>
  <div class="config-editor flex flex-col gap-md">
    <div class="header-actions actions">
      <Button variant="primary" @click="saveConfig" :disabled="isSaving">
        <font-awesome-icon v-if="isSaving" :icon="['far', 'spinner']" spin />
        {{ isSaving ? 'Saving...' : 'Save Configuration' }}
      </Button>
      <Button variant="muted" @click="loadDefaults">Load Defaults</Button>
    </div>

    <!-- General Settings -->
    <Accordion header="General Settings" :open="true">
      <div class="accordion-content">
        <p class="description">Basic information about your application.</p>
        <table>
          <tbody>
            <tr>
              <td>
                Course Title
                <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('title')" class="help-icon" />
              </td>
              <td><Input v-model="localConfig.title" type="text" placeholder="e.g., COMP9020" /></td>
            </tr>
            <tr>
              <td>
                Tool Name
                <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('tool')" class="help-icon" />
              </td>
              <td><Input v-model="localConfig.tool" type="text" placeholder="e.g., Proof Assistant 2.0" /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </Accordion>

    <!-- UI Features -->
    <Accordion header="UI Features" :open="false">
      <div class="accordion-content">
        <p class="description">Control which UI elements are visible and enabled.</p>
        <table>
          <tbody>
            <tr>
              <td>
                Show Navbar
                <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('navbar')" class="help-icon" />
              </td>
              <td><font-awesome-icon :icon="localConfig.ui.navbar ? ['far', 'square-check'] : ['far', 'square']" @click="localConfig.ui.navbar = !localConfig.ui.navbar" class="checkbox-icon" /></td>
            </tr>
            <tr>
              <td>
                Show Logo
                <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('logo')" class="help-icon" />
              </td>
              <td><font-awesome-icon :icon="localConfig.ui.logo ? ['far', 'square-check'] : ['far', 'square']" @click="localConfig.ui.logo = !localConfig.ui.logo" class="checkbox-icon" /></td>
            </tr>
            <tr v-if="localConfig.ui.logo">
              <td>
                Logo Path
                <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('logo-path')" class="help-icon" />
              </td>
              <td><Input v-model="localConfig.ui['logo-path']" type="text" placeholder="logo.png" /></td>
            </tr>
            <tr>
              <td>
                Enable Playground
                <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('playground')" class="help-icon" />
              </td>
              <td><font-awesome-icon :icon="localConfig.ui.playground ? ['far', 'square-check'] : ['far', 'square']" @click="localConfig.ui.playground = !localConfig.ui.playground" class="checkbox-icon" /></td>
            </tr>
            <tr>
              <td>
                Enable Authentication
                <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('authentication')" class="help-icon" />
              </td>
              <td><font-awesome-icon :icon="localConfig.ui.authentication ? ['far', 'square-check'] : ['far', 'square']" @click="localConfig.ui.authentication = !localConfig.ui.authentication" class="checkbox-icon" /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </Accordion>

    <!-- Visual Settings -->
    <Accordion header="Visual Settings" :open="false">
      <div class="accordion-content">
        <p class="description">Customize visual appearance with shadows and border radius.</p>
        <table>
          <tbody>
            <tr>
              <td>
                Enable 3D Shadows
                <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('3d-shadows')" class="help-icon" />
              </td>
              <td><font-awesome-icon :icon="localConfig.ui['3d-shadows'] ? ['far', 'square-check'] : ['far', 'square']" @click="toggleShadows" class="checkbox-icon" /></td>
            </tr>
            <tr>
              <td>
                Border Radius ({{ localConfig.ui['border-radius'] }})
                <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('border-radius')" class="help-icon" />
              </td>
              <td><input type="range" v-model.number="borderRadiusValue" @input="applyStyles" min="0" max="16" step="1" /></td>
            </tr>
            <tr>
              <td>
                Shadow Depth ({{ localConfig.ui['shadow-depth'] || '5px' }})
                <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('shadow-depth')" class="help-icon" />
              </td>
              <td><input type="range" v-model.number="shadowDepthValue" @input="applyStyles" min="0" max="10" step="1" /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </Accordion>

    <!-- Colors -->
    <Accordion header="Colors" :open="false">
      <div class="accordion-content">
        <p class="description">Define the color scheme for the application.</p>
        <table>
          <tbody>
            <tr>
              <td>Primary Colour</td>
              <td class="color-cell">
                <input type="color" v-model="localConfig.ui.colors.primary" @change="applyStyles" />
                <Input v-model="localConfig.ui.colors.primary" type="text" />
              </td>
            </tr>
            <tr>
              <td>Secondary Colour</td>
              <td class="color-cell">
                <input type="color" v-model="localConfig.ui.colors.secondary" @change="applyStyles" />
                <Input v-model="localConfig.ui.colors.secondary" type="text" />
              </td>
            </tr>
            <tr>
              <td>Success Colour</td>
              <td class="color-cell">
                <input type="color" v-model="localConfig.ui.colors.success" @change="applyStyles" />
                <Input v-model="localConfig.ui.colors.success" type="text" />
              </td>
            </tr>
            <tr>
              <td>Error Colour</td>
              <td class="color-cell">
                <input type="color" v-model="localConfig.ui.colors.error" @change="applyStyles" />
                <Input v-model="localConfig.ui.colors.error" type="text" />
              </td>
            </tr>
            <tr>
              <td>Background Colour</td>
              <td class="color-cell">
                <input type="color" v-model="localConfig.ui.colors.background" @change="applyStyles" />
                <Input v-model="localConfig.ui.colors.background" type="text" />
              </td>
            </tr>
            <tr>
              <td>Text Colour</td>
              <td class="color-cell">
                <input type="color" v-model="localConfig.ui.colors.text" @change="applyStyles" />
                <Input v-model="localConfig.ui.colors.text" type="text" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Accordion>

    <!-- Proof Settings -->
    <Accordion header="Proof Settings" :open="false">
      <div class="accordion-content">
        <p class="description">Configure proof validation and custom law behavior.</p>
        <table>
          <tbody>
            <tr>
              <td>
                Enable Meta Laws
                <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('meta-laws')" class="help-icon" />
              </td>
              <td><font-awesome-icon :icon="localConfig.playground.meta ? ['far', 'square-check'] : ['far', 'square']" @click="localConfig.playground.meta = !localConfig.playground.meta" class="checkbox-icon" /></td>
            </tr>
            <tr>
              <td>
                Enable Custom Laws
                <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('custom-laws')" class="help-icon" />
              </td>
              <td><font-awesome-icon :icon="localConfig.playground.custom ? ['far', 'square-check'] : ['far', 'square']" @click="localConfig.playground.custom = !localConfig.playground.custom" class="checkbox-icon" /></td>
            </tr>
            <tr>
              <td>
                Strict Validation Mode
                <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('strict-mode')" class="help-icon" />
              </td>
              <td><font-awesome-icon :icon="localConfig.proof.strict ? ['far', 'square-check'] : ['far', 'square']" @click="localConfig.proof.strict = !localConfig.proof.strict" class="checkbox-icon" /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </Accordion>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import Button from '@/components/Button.vue';
import Input from '@/components/Input.vue';
import Accordion from '@/components/Accordion.vue';
import { useAlert } from '@/composables/useAlert';
import { fetchStatic, updateConfig } from '@/utils/api';

const props = defineProps({
  modelValue: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['update:modelValue']);

const { showAlert, showConfirm } = useAlert();

const localConfig = ref(JSON.parse(JSON.stringify(props.modelValue)));
// No ui.colors means the shared tokens set them; give the pickers a place.
localConfig.value.ui.colors ??= {};
const isSaving = ref(false);

const borderRadiusValue = computed({
  get: () => parseInt(localConfig.value.ui['border-radius']) || 0,
  set: (val) => {
    localConfig.value.ui['border-radius'] = `${val}px`;
  }
});

const shadowDepthValue = computed({
  get: () => parseInt(localConfig.value.ui['shadow-depth']) || 5,
  set: (val) => {
    localConfig.value.ui['shadow-depth'] = `${val}px`;
  }
});

const formatColorName = (key) => {
  return key.charAt(0).toUpperCase() + key.slice(1);
};

// Lighten color function (same as config.js)
const lightenColor = (color, percent) => {
  const num = parseInt(color.replace('#', ''), 16);
  const amt = Math.round(2.55 * percent);
  const R = (num >> 16) + amt;
  const G = ((num >> 8) & 0x00ff) + amt;
  const B = (num & 0x0000ff) + amt;
  return (
    '#' +
    (
      0x1000000 +
      (R < 255 ? (R < 1 ? 0 : R) : 255) * 0x10000 +
      (G < 255 ? (G < 1 ? 0 : G) : 255) * 0x100 +
      (B < 255 ? (B < 1 ? 0 : B) : 255)
    )
      .toString(16)
      .slice(1)
  );
};

// Apply styles exactly like config.js does
const applyStyles = () => {
  const root = document.documentElement;
  const colors = localConfig.value.ui.colors;
  const use3DShadows = localConfig.value.ui['3d-shadows'];

  // Set base colors
  Object.entries(colors).forEach(([key, value]) => {
    root.style.setProperty(`--color-${key}`, value);
  });

  const textColor = colors.text;
  const primaryColor = colors.primary;
  const secondaryColor = colors.secondary;
  const successColor = colors.success;
  const errorColor = colors.error;

  // PRIMARY
  if (primaryColor) {
    root.style.setProperty(`--color-primary-light`, lightenColor(primaryColor, 60));
    root.style.setProperty(`--border-primary`, primaryColor);
    root.style.setProperty(`--bg-primary`, use3DShadows ? lightenColor(primaryColor, 40) : 'transparent');
  }

  // SECONDARY
  if (secondaryColor) {
    root.style.setProperty(`--color-secondary-light`, lightenColor(secondaryColor, 60));
    root.style.setProperty(`--border-secondary`, secondaryColor);
    root.style.setProperty(`--bg-secondary`, use3DShadows ? lightenColor(secondaryColor, 40) : 'transparent');
  }

  // MUTED
  if (textColor) {
    root.style.setProperty(`--color-muted-light`, lightenColor(textColor, 80));
    root.style.setProperty(`--border-muted`, textColor);
    root.style.setProperty(`--bg-muted`, use3DShadows ? lightenColor(textColor, 40) : 'transparent');
  }

  // SUCCESS
  if (successColor) {
    root.style.setProperty(`--color-success-light`, lightenColor(successColor, 60));
    root.style.setProperty(`--border-success`, successColor);
  }

  // ERROR
  if (errorColor) {
    root.style.setProperty(`--color-error-light`, lightenColor(errorColor, 60));
    root.style.setProperty(`--border-error`, errorColor);
  }

  // Border radius
  root.style.setProperty('--border-radius', localConfig.value.ui['border-radius']);

  // Shadow depth
  root.style.setProperty('--shadow-depth', localConfig.value.ui['shadow-depth'] || '5px');

  // 3D shadows class
  if (use3DShadows) {
    root.classList.add('shadows-3d');
  } else {
    root.classList.remove('shadows-3d');
  }
};

const toggleShadows = () => {
  localConfig.value.ui['3d-shadows'] = !localConfig.value.ui['3d-shadows'];
  applyStyles();
};

const showHelp = async (topic) => {
  const helpTexts = {
    'title': 'The course title displayed at the top of the Dashboard page. This helps students identify which course they are working on.',
    'tool': 'The name of this application. Currently used for identification and can be customised to match your course requirements.',
    'navbar': 'Shows or hides the navigation bar at the top. The navbar contains buttons for Problems, Dashboard, Playground (if enabled), and Login (if auth is enabled).',
    'logo': 'Shows or hides a logo image in the application. When enabled, you must provide a logo image path.',
    'logo-path': 'Path to the logo image file relative to the public folder (e.g., "logo.png" or "images/logo.svg").',
    'playground': 'Shows or hides the Playground button in the navbar. The Playground is a free-form environment where students can create and save custom proofs without solving specific problems.',
    'authentication': 'Shows or hides authentication features. When enabled, the Login button appears and student progress is tracked. When disabled, the app runs in anonymous mode.',
    '3d-shadows': 'Enables 3D depth effect with layered shadows on UI elements like buttons and cards. This gives the interface a more tactile, dimensional appearance. Shadow depth can be configured separately.',
    'shadow-depth': 'Controls how far the shadow extends from UI elements (in pixels). Higher values create a more pronounced 3D effect. Only visible when 3D shadows are enabled.',
    'border-radius': 'Controls the roundness of corners for UI elements. 0px = sharp corners, 16px = very rounded corners. Affects buttons, cards, and input fields.',
    'meta-laws': 'Enables higher-order transformations including: (1) Duals of custom laws - if you have A ∪ B = B ∪ A, you also get A ∩ B = B ∩ A, and (2) Complement recognition in set theory.',
    'custom-laws': 'Allows students to use their saved Playground proofs as custom rules when solving problems. The proofs can be selected via "Manage Custom Laws" and applied like any other rule.',
    'strict-mode': 'When enabled, students can only apply a rule in ONE place per step. When disabled, rules can be applied in multiple places simultaneously in a single step.'
  };

  await showAlert(helpTexts[topic] || 'No help available for this option.');
};

const saveConfig = async () => {
  isSaving.value = true;

  try {
    const result = await updateConfig(localConfig.value);

    if (result && result.success) {
      showAlert('Configuration saved successfully!', {
        variant: 'success',
        title: 'Saved'
      });
    } else {
      throw new Error(result?.error || 'Failed to save configuration');
    }
  } catch (err) {
    showAlert(err.message || 'Failed to save configuration', {
      variant: 'error',
      title: 'Error'
    });
  } finally {
    isSaving.value = false;
  }
};

const loadDefaults = async () => {
  if (!await showConfirm('This will replace current configuration with defaults. Continue?', { confirmText: 'Replace', cancelText: 'Cancel' })) {
    return;
  }

  try {
    const data = await fetchStatic('/defaults/config.json');
    localConfig.value = data;
    localConfig.value.ui.colors ??= {};
    applyStyles();
  } catch (err) {
    console.error('Error loading default config:', err);
    await showAlert('Failed to load default configuration.', { variant: 'error' });
  }
};

// Apply on mount
onMounted(() => {
  applyStyles();
});

watch(localConfig, (newValue) => {
  emit('update:modelValue', newValue);
}, { deep: true });
</script>

<style scoped>
.accordion-content {
  padding: var(--padding-md);
}

.description {
  margin: 0 0 var(--spacing-md) 0;
  color: var(--site-color-muted);
  font-size: var(--font-size-sm);
}

.checkbox-icon {
  cursor: pointer;
  font-size: var(--icon-size-lg);
}

.help-icon {
  cursor: help;
  font-size: var(--font-size-sm);
  color: var(--site-color-muted);
  margin-left: var(--spacing-xs);
}

.help-icon:hover {
  color: var(--color-text);
}

.color-cell {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
}

.color-cell input[type="color"] {
  width: 50px;
  height: 36px;
  border: var(--border-width) solid var(--border-muted);
  border-radius: var(--border-radius);
  cursor: pointer;
  flex-shrink: 0;
}

.color-cell input[type="text"],
.color-cell .input {
  flex: 1;
  min-width: 0;
}
</style>
