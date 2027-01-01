/// @desc Entry point of the application.

function app_event_create()
{
	// GML
	enums()
	gml_release_mode(true)
	objects_indexed()
	
	// Development settings and arguments
	debug_startup()
	api_startup()
	
	// Ensure deterministic behavior for tests
	if (test_project != "")
		random_set_seed(0)
	else
		randomize()
	
	// Start program
	if (!app_startup())
		game_end()
	else if (test_project = "")
		api_enabled = api_server_start()
}
