function error(name)
{
	var text = text_get(name);
	
	log("ERROR", text)
	
	// Report to the API instead of waiting for the user
	if (api_running)
		return api_error(text)
	
	message_set_caption(text_get(name + "_caption"))
	show_message(text)
	
	return null
}
