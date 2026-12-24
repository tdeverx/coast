<script lang="ts">import Side from './DashSide.svelte'; import Dash from '../dash/Dash.svelte'; import { everything } from '../dash/catalogue'; const start = everything();</script>
<Dash {start} /><Side />
