<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<svelte:head>
	<title>Tra quanto passa</title>
</svelte:head>

<header>
	<h1 class="font-semibold text-4xl">Tra quanto passa</h1>
</header>

<main class="my-8">
	<p>
		I dati degli autobus mostrati sul sito sono forniti da <strong>Trentino Trasporti</strong>. Se perdi l'autobus non è
		colpa mia. Se mancano i dati in tempo reale non è colpa mia.
	</p>

	<p>
		Il progetto non è comunque in alcun modo affiliato con Trentino Trasporti o con la Provincia Autonoma di
		Trento.
	</p>

	<p>
		La posizione geografica opzionalmente raccolta nelle pagine con la lista delle fermate non
		viene mai inviata al server. Viene utilizzata esclusivamente sul tuo dispositivo per calcolare la
		distanza dalle fermate.
	</p>

	<p>
		Per contattare l'autore del sito:
		<a href="mailto:ciao@traquantopassa.in">ciao@traquantopassa.in</a>
	</p>

	<p>
		Il codice sorgente è pubblicato
		<a target="_blank" href="https://github.com/matteocontrini/traquantopassa">su GitHub</a>.
	</p>

	<p class="mt-10">
		<a class="px-3 py-2 rounded-md no-underline bg-neutral-800 hover:bg-neutral-700" href={resolve('/')}>
			🚍 Lista fermate autobus
		</a>
	</p>
</main>
