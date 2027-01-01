/// @desc Sets up the local API that lets other programs on this computer control Mine-imator.

function api_startup()
{
	globalvar api_enabled, api_running, api_reply_active, api_error_text, api_busy_text, api_created_tl;
	globalvar api_render_active, api_render_width, api_render_height, api_render_region_start, api_render_region_end, api_render_file, api_render_camera, api_render_camera_custom;

	api_enabled = false
	api_running = false
	api_reply_active = false
	api_error_text = ""
	api_busy_text = ""
	api_created_tl = null

	api_render_active = false
	api_render_width = 0
	api_render_height = 0
	api_render_region_start = null
	api_render_region_end = null
	api_render_file = ""
	api_render_camera = null
	api_render_camera_custom = false
	
	globalvar text_arabic_font, text_arabic_font_no_aa, text_arabic_font_loaded;
	text_arabic_font = null
	text_arabic_font_no_aa = null
	text_arabic_font_loaded = false
	
	api_options_startup()
}
